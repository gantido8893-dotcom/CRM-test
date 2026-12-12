package crm

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

func (s *Store) EnqueueJob(ctx context.Context, jobType string, payload any, runAt time.Time, dedupeKey *string) (bool, error) {
	tag, err := s.pool.Exec(ctx, `
		insert into public.jobs (type, payload, run_at, dedupe_key)
		values ($1, $2::jsonb, $3, $4)
		on conflict (dedupe_key) where dedupe_key is not null do nothing`,
		jobType, payload, runAt, dedupeKey)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (s *Store) ClaimJobs(ctx context.Context, limit int) ([]Job, error) {
	rows, err := s.pool.Query(ctx, `
		update public.jobs
		set status = 'running', attempts = attempts + 1, updated_at = now()
		where id in (
			select id from public.jobs
			where status = 'pending' and run_at <= now()
			order by run_at, id
			for update skip locked
			limit $1
		)
		returning id, type, payload, run_at, status, attempts, last_error, dedupe_key`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	jobs := []Job{}
	for rows.Next() {
		var j Job
		if err := rows.Scan(&j.ID, &j.Type, &j.Payload, &j.RunAt, &j.Status, &j.Attempts, &j.LastError, &j.DedupeKey); err != nil {
			return nil, err
		}
		jobs = append(jobs, j)
	}
	return jobs, rows.Err()
}

func (s *Store) FinishJob(ctx context.Context, id int64, failed bool, errText string) error {
	status := "done"
	var msg *string
	if failed {
		status = "failed"
		if errText != "" {
			msg = &errText
		}
	}
	_, err := s.pool.Exec(ctx, `
		update public.jobs
		set status = $2, last_error = $3, updated_at = now()
		where id = $1`, id, status, msg)
	return err
}

func (s *Store) ListUnprocessedOutbox(ctx context.Context, orgID string, limit int) ([]OutboxEvent, error) {
	rows, err := s.pool.Query(ctx, `
		select id, event_type, record_type, coalesce(record_id::text, ''),
		       coalesce(payload->>'organization_id', ''), payload, created_at
		from public.outbox_events
		where processed_at is null and coalesce(payload->>'organization_id', '') = $1
		order by id
		limit $2`, orgID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := []OutboxEvent{}
	for rows.Next() {
		var e OutboxEvent
		var recordID string
		if err := rows.Scan(&e.ID, &e.EventType, &e.RecordType, &recordID, &e.OrganizationID, &e.Payload, &e.CreatedAt); err != nil {
			return nil, err
		}
		if recordID != "" {
			e.RecordID = &recordID
		}
		items = append(items, e)
	}
	return items, rows.Err()
}

func (s *Store) MarkOutboxProcessed(ctx context.Context, id int64) error {
	_, err := s.pool.Exec(ctx, `update public.outbox_events set processed_at = now() where id = $1`, id)
	return err
}

const emailTemplateSelect = `id::text, organization_id::text, name, subject, body, created_at, updated_at`

func scanEmailTemplate(row pgx.Row) (EmailTemplate, error) {
	var t EmailTemplate
	err := row.Scan(&t.ID, &t.OrganizationID, &t.Name, &t.Subject, &t.Body, &t.CreatedAt, &t.UpdatedAt)
	return t, err
}

func (s *Store) ListEmailTemplates(ctx context.Context, orgID string) ([]EmailTemplate, error) {
	rows, err := s.pool.Query(ctx, `select `+emailTemplateSelect+` from public.email_templates where organization_id = $1::uuid order by name`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []EmailTemplate{}
	for rows.Next() {
		var t EmailTemplate
		if err := rows.Scan(&t.ID, &t.OrganizationID, &t.Name, &t.Subject, &t.Body, &t.CreatedAt, &t.UpdatedAt); err != nil {
			return nil, err
		}
		items = append(items, t)
	}
	return items, rows.Err()
}

func (s *Store) GetEmailTemplate(ctx context.Context, orgID, id string) (EmailTemplate, error) {
	t, err := scanEmailTemplate(s.pool.QueryRow(ctx, `select `+emailTemplateSelect+` from public.email_templates where organization_id = $1::uuid and id = $2::uuid`, orgID, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

func (s *Store) CreateEmailTemplate(ctx context.Context, orgID string, in EmailTemplateInput) (EmailTemplate, error) {
	return scanEmailTemplate(s.pool.QueryRow(ctx, `
		insert into public.email_templates (organization_id, name, subject, body)
		values ($1::uuid, $2, $3, $4)
		returning `+emailTemplateSelect, orgID, in.Name, in.Subject, in.Body))
}

func (s *Store) UpdateEmailTemplate(ctx context.Context, orgID, id string, in EmailTemplateInput) (EmailTemplate, error) {
	t, err := scanEmailTemplate(s.pool.QueryRow(ctx, `
		update public.email_templates set name = $3, subject = $4, body = $5
		where organization_id = $1::uuid and id = $2::uuid
		returning `+emailTemplateSelect, orgID, id, in.Name, in.Subject, in.Body))
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

func (s *Store) DeleteEmailTemplate(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx, `delete from public.email_templates where organization_id = $1::uuid and id = $2::uuid`, orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

const automationRuleSelect = `id::text, organization_id::text, name, enabled, trigger_type, trigger_config, conditions, actions, created_at, updated_at`

func scanAutomationRule(row pgx.Row) (AutomationRule, error) {
	var r AutomationRule
	err := row.Scan(&r.ID, &r.OrganizationID, &r.Name, &r.Enabled, &r.TriggerType, &r.TriggerConfig, &r.Conditions, &r.Actions, &r.CreatedAt, &r.UpdatedAt)
	return r, err
}

func (s *Store) ListAutomationRules(ctx context.Context, orgID string) ([]AutomationRule, error) {
	rows, err := s.pool.Query(ctx, `select `+automationRuleSelect+` from public.automation_rules where organization_id = $1::uuid order by created_at desc`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []AutomationRule{}
	for rows.Next() {
		var r AutomationRule
		if err := rows.Scan(&r.ID, &r.OrganizationID, &r.Name, &r.Enabled, &r.TriggerType, &r.TriggerConfig, &r.Conditions, &r.Actions, &r.CreatedAt, &r.UpdatedAt); err != nil {
			return nil, err
		}
		if r.TriggerConfig == nil {
			r.TriggerConfig = map[string]any{}
		}
		if r.Conditions == nil {
			r.Conditions = []any{}
		}
		if r.Actions == nil {
			r.Actions = []any{}
		}
		items = append(items, r)
	}
	return items, rows.Err()
}

func (s *Store) GetAutomationRule(ctx context.Context, orgID, id string) (AutomationRule, error) {
	r, err := scanAutomationRule(s.pool.QueryRow(ctx, `select `+automationRuleSelect+` from public.automation_rules where organization_id = $1::uuid and id = $2::uuid`, orgID, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return r, ErrNotFound
	}
	return r, err
}

func (s *Store) CreateAutomationRule(ctx context.Context, orgID string, in AutomationRuleInput) (AutomationRule, error) {
	return scanAutomationRule(s.pool.QueryRow(ctx, `
		insert into public.automation_rules (organization_id, name, enabled, trigger_type, trigger_config, conditions, actions)
		values ($1::uuid, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb)
		returning `+automationRuleSelect,
		orgID, in.Name, in.Enabled, in.TriggerType, in.TriggerConfig, in.Conditions, in.Actions))
}

func (s *Store) UpdateAutomationRule(ctx context.Context, orgID, id string, in AutomationRuleInput) (AutomationRule, error) {
	r, err := scanAutomationRule(s.pool.QueryRow(ctx, `
		update public.automation_rules
		set name = $3, enabled = $4, trigger_type = $5, trigger_config = $6::jsonb, conditions = $7::jsonb, actions = $8::jsonb
		where organization_id = $1::uuid and id = $2::uuid
		returning `+automationRuleSelect,
		orgID, id, in.Name, in.Enabled, in.TriggerType, in.TriggerConfig, in.Conditions, in.Actions))
	if errors.Is(err, pgx.ErrNoRows) {
		return r, ErrNotFound
	}
	return r, err
}

func (s *Store) DeleteAutomationRule(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx, `delete from public.automation_rules where organization_id = $1::uuid and id = $2::uuid`, orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) RecordAutomationRun(ctx context.Context, orgID string, ruleID *string, eventID *int64, status, idempotencyKey string, input, result map[string]any, errText *string) error {
	_, err := s.pool.Exec(ctx, `
		insert into public.automation_runs (organization_id, rule_id, event_id, status, idempotency_key, input, result, error)
		values ($1::uuid, $2::uuid, $3, $4, $5, $6::jsonb, $7::jsonb, $8)
		on conflict (idempotency_key) where idempotency_key is not null do nothing`,
		orgID, ruleID, eventID, status, idempotencyKey, input, result, errText)
	return err
}

func (s *Store) ListAutomationRuns(ctx context.Context, orgID string, limit int) ([]AutomationRun, error) {
	rows, err := s.pool.Query(ctx, `
		select id, organization_id::text, rule_id::text, event_id, status, idempotency_key, input, result, error, created_at, updated_at
		from public.automation_runs
		where organization_id = $1::uuid
		order by created_at desc
		limit $2`, orgID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []AutomationRun{}
	for rows.Next() {
		var r AutomationRun
		if err := rows.Scan(&r.ID, &r.OrganizationID, &r.RuleID, &r.EventID, &r.Status, &r.IdempotencyKey, &r.Input, &r.Result, &r.Error, &r.CreatedAt, &r.UpdatedAt); err != nil {
			return nil, err
		}
		if r.Input == nil {
			r.Input = map[string]any{}
		}
		if r.Result == nil {
			r.Result = map[string]any{}
		}
		items = append(items, r)
	}
	return items, rows.Err()
}

type DueActivity struct {
	Activity
	OwnerEmail string
}

const dueActivityCols = `a.id::text, a.organization_id::text, a.type, a.subject, a.body,
	a.due_at, a.completed_at, a.related_type, a.related_id::text, a.owner_id::text, a.created_at, a.updated_at`

func (s *Store) ListDueActivities(ctx context.Context, orgID string, limit int) ([]DueActivity, error) {
	rows, err := s.pool.Query(ctx, `
		select `+dueActivityCols+`, coalesce(u.email, '')
		from public.activities a
		left join public.users u on u.id = a.owner_id
		where a.organization_id = $1::uuid
		  and a.completed_at is null
		  and a.due_at is not null
		  and a.due_at <= now() + interval '15 minutes'
		order by a.due_at
		limit $2`, orgID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []DueActivity{}
	for rows.Next() {
		var d DueActivity
		if err := rows.Scan(&d.ID, &d.OrganizationID, &d.Type, &d.Subject, &d.Body, &d.DueAt, &d.CompletedAt, &d.RelatedType, &d.RelatedID, &d.OwnerID, &d.CreatedAt, &d.UpdatedAt, &d.OwnerEmail); err != nil {
			return nil, err
		}
		items = append(items, d)
	}
	return items, rows.Err()
}

func (s *Store) SaveSnapshot(ctx context.Context, orgID string, date time.Time, payload any) error {
	_, err := s.pool.Exec(ctx, `
		insert into public.report_snapshots (organization_id, snapshot_date, payload)
		values ($1::uuid, $2::date, $3::jsonb)
		on conflict (organization_id, snapshot_date) do update set payload = excluded.payload`,
		orgID, date, payload)
	return err
}

func (s *Store) PipelineSummary(ctx context.Context, orgID string) (map[string]any, error) {
	rows, err := s.pool.Query(ctx, `
		select coalesce(currency, 'PHP'), status, count(*), coalesce(sum(amount), 0)
		from public.deals
		where organization_id = $1::uuid
		group by currency, status
		order by currency, status`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	byCurrency := map[string]any{}
	for rows.Next() {
		var currency, status string
		var count int64
		var amount float64
		if err := rows.Scan(&currency, &status, &count, &amount); err != nil {
			return nil, err
		}
		bucket, ok := byCurrency[currency].(map[string]any)
		if !ok {
			bucket = map[string]any{}
			byCurrency[currency] = bucket
		}
		bucket[status] = map[string]any{"count": count, "amount": amount}
	}
	return map[string]any{"by_currency": byCurrency}, rows.Err()
}

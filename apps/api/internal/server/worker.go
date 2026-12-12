package server

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/smtp"
	"strings"
	"time"

	"crm/api/internal/config"
	"crm/api/internal/crm"
)

type EmailSender struct {
	cfg config.Config
	log *slog.Logger
}

func NewEmailSender(cfg config.Config, log *slog.Logger) *EmailSender {
	return &EmailSender{cfg: cfg, log: log}
}

func (e *EmailSender) Send(to, subject, body string) error {
	to = strings.TrimSpace(to)
	if to == "" {
		return fmt.Errorf("missing recipient")
	}
	from := e.cfg.SMTPFrom
	if from == "" {
		from = e.cfg.SMTPUser
	}
	if e.cfg.SMTPHost == "" || e.cfg.SMTPUser == "" || e.cfg.SMTPPass == "" || from == "" {
		e.log.Info("email send skipped (smtp not configured)", "to", to, "subject", subject)
		return nil
	}

	msg := []byte("From: " + from + "\r\n" +
		"To: " + to + "\r\n" +
		"Subject: " + subject + "\r\n" +
		"MIME-Version: 1.0\r\n" +
		"Content-Type: text/plain; charset=\"utf-8\"\r\n\r\n" +
		body + "\r\n")

	addr := fmt.Sprintf("%s:%d", e.cfg.SMTPHost, e.cfg.SMTPPort)
	auth := smtp.PlainAuth("", e.cfg.SMTPUser, e.cfg.SMTPPass, e.cfg.SMTPHost)
	return smtp.SendMail(addr, auth, from, []string{to}, msg)
}

type Worker struct {
	store *crm.Store
	email *EmailSender
	log   *slog.Logger
	orgID string
}

func NewWorker(store *crm.Store, email *EmailSender, orgID string, log *slog.Logger) *Worker {
	return &Worker{store: store, email: email, orgID: orgID, log: log}
}

func (w *Worker) RunTick(ctx context.Context) (map[string]any, error) {
	result := map[string]any{"jobs_ran": 0, "jobs_failed": 0, "reminders_enqueued": 0, "outbox_processed": 0}
	if w.store == nil || w.orgID == "" {
		return result, nil
	}

	reminders, err := w.enqueueDueActivityReminders(ctx)
	if err != nil {
		return result, err
	}
	result["reminders_enqueued"] = reminders

	processed, err := w.processOutbox(ctx, 50)
	if err != nil {
		return result, err
	}
	result["outbox_processed"] = processed

	jobs, err := w.store.ClaimJobs(ctx, 20)
	if err != nil {
		return result, err
	}
	ran := 0
	failed := 0
	for _, job := range jobs {
		if err := w.runJob(ctx, job); err != nil {
			failed++
			_ = w.store.FinishJob(ctx, job.ID, true, err.Error())
			w.log.Error("job failed", "id", job.ID, "type", job.Type, "error", err)
			continue
		}
		ran++
		_ = w.store.FinishJob(ctx, job.ID, false, "")
	}
	result["jobs_ran"] = ran
	result["jobs_failed"] = failed
	return result, nil
}

func (w *Worker) RunSnapshot(ctx context.Context) (map[string]any, error) {
	if w.store == nil || w.orgID == "" {
		return map[string]any{"snapshots": 0}, nil
	}
	payload, err := w.store.PipelineSummary(ctx, w.orgID)
	if err != nil {
		return nil, err
	}
	if err := w.store.SaveSnapshot(ctx, w.orgID, time.Now().UTC(), payload); err != nil {
		return nil, err
	}
	return map[string]any{"snapshots": 1, "payload": payload}, nil
}

func (w *Worker) enqueueDueActivityReminders(ctx context.Context) (int, error) {
	items, err := w.store.ListDueActivities(ctx, w.orgID, 100)
	if err != nil {
		return 0, err
	}
	count := 0
	for _, a := range items {
		if a.OwnerEmail == "" || a.DueAt == nil {
			continue
		}
		dedupe := "activity_due:" + a.ID + ":" + a.DueAt.UTC().Format(time.RFC3339)
		payload := map[string]any{
			"to":      a.OwnerEmail,
			"subject": "Reminder: " + a.Subject,
			"body":    fmt.Sprintf("Activity '%s' (%s) is due at %s.", a.Subject, a.Type, a.DueAt.Format(time.RFC1123)),
		}
		created, err := w.store.EnqueueJob(ctx, "send_email", payload, time.Now().UTC(), &dedupe)
		if err != nil {
			return count, err
		}
		if created {
			count++
		}
	}
	return count, nil
}

func (w *Worker) processOutbox(ctx context.Context, limit int) (int, error) {
	events, err := w.store.ListUnprocessedOutbox(ctx, w.orgID, limit)
	if err != nil {
		return 0, err
	}
	processed := 0
	for _, ev := range events {
		if err := w.handleOutboxEvent(ctx, ev); err != nil {
			w.log.Error("outbox event failed", "id", ev.ID, "error", err)
			// mark processed to avoid poison-loop in prototype; runs table captures detail
		}
		if err := w.store.MarkOutboxProcessed(ctx, ev.ID); err != nil {
			return processed, err
		}
		processed++
	}
	return processed, nil
}

func (w *Worker) handleOutboxEvent(ctx context.Context, ev crm.OutboxEvent) error {
	rules, err := w.store.ListAutomationRules(ctx, w.orgID)
	if err != nil {
		return err
	}
	var envelope map[string]any
	_ = json.Unmarshal(ev.Payload, &envelope)

	for _, rule := range rules {
		if !rule.Enabled || rule.TriggerType != ev.EventType {
			continue
		}
		idempotency := fmt.Sprintf("rule:%s:event:%d", rule.ID, ev.ID)
		runInput := map[string]any{"event_type": ev.EventType, "record_type": ev.RecordType, "record_id": ev.RecordID, "payload": envelope}
		runResult := map[string]any{"actions": []any{}}
		var runErr *string
		status := "done"

		actionsOut := []any{}
		for i, raw := range rule.Actions {
			action, ok := raw.(map[string]any)
			if !ok {
				continue
			}
			actionType, _ := action["type"].(string)
			switch actionType {
			case "send_email":
				to, _ := action["to"].(string)
				subject, _ := action["subject"].(string)
				body, _ := action["body"].(string)
				if subject == "" {
					subject = "CRM notification"
				}
				payload := map[string]any{"to": to, "subject": subject, "body": body}
				dedupe := fmt.Sprintf("rule_action:%s:event:%d:%d", rule.ID, ev.ID, i)
				_, err := w.store.EnqueueJob(ctx, "send_email", payload, time.Now().UTC(), &dedupe)
				if err != nil {
					msg := err.Error()
					runErr = &msg
					status = "failed"
				}
				actionsOut = append(actionsOut, map[string]any{"type": "send_email", "to": to, "enqueued": err == nil})
			case "create_activity":
				subject, _ := action["subject"].(string)
				if subject == "" {
					subject = "Follow up"
				}
				activityType, _ := action["activity_type"].(string)
				if activityType == "" {
					activityType = "task"
				}
				var relatedID *string
				if ev.RecordID != nil && *ev.RecordID != "" {
					relatedID = ev.RecordID
				}
				relatedType := ev.RecordType
				_, err := w.store.CreateActivity(ctx, w.orgID, crm.ActivityInput{
					Type:        activityType,
					Subject:     subject,
					Body:        nil,
					DueAt:       nil,
					CompletedAt: nil,
					RelatedType: &relatedType,
					RelatedID:   relatedID,
					OwnerID:     nil,
				})
				if err != nil {
					msg := err.Error()
					runErr = &msg
					status = "failed"
				}
				actionsOut = append(actionsOut, map[string]any{"type": "create_activity", "subject": subject, "ok": err == nil})
			default:
				actionsOut = append(actionsOut, map[string]any{"type": actionType, "skipped": true})
			}
		}
		runResult["actions"] = actionsOut
		ruleID := rule.ID
		eventID := ev.ID
		if err := w.store.RecordAutomationRun(ctx, w.orgID, &ruleID, &eventID, status, idempotency, runInput, runResult, runErr); err != nil {
			w.log.Error("record automation run failed", "error", err)
		}
	}
	return nil
}

func (w *Worker) runJob(ctx context.Context, job crm.Job) error {
	switch job.Type {
	case "send_email":
		var p struct {
			To      string `json:"to"`
			Subject string `json:"subject"`
			Body    string `json:"body"`
		}
		if err := json.Unmarshal(job.Payload, &p); err != nil {
			return err
		}
		if p.To == "" {
			return fmt.Errorf("send_email job missing to")
		}
		return w.email.Send(p.To, p.Subject, p.Body)
	default:
		w.log.Info("unknown job type skipped", "type", job.Type, "id", job.ID)
		return nil
	}
}

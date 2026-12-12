package crm

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

const emailAccountCols = `id::text, organization_id::text, provider, email, display_name,
	token_expires_at, scope, sync_cursor, status, last_synced_at, last_error,
	(refresh_token_enc is not null) as has_refresh_token, created_at, updated_at`

func scanEmailAccount(row pgx.Row) (EmailAccount, error) {
	var a EmailAccount
	err := row.Scan(&a.ID, &a.OrganizationID, &a.Provider, &a.Email, &a.DisplayName,
		&a.TokenExpiresAt, &a.Scope, &a.SyncCursor, &a.Status, &a.LastSyncedAt, &a.LastError,
		&a.HasRefreshToken, &a.CreatedAt, &a.UpdatedAt)
	if a.SyncCursor == nil {
		a.SyncCursor = map[string]any{}
	}
	return a, err
}

func (s *Store) ListEmailAccounts(ctx context.Context, orgID string) ([]EmailAccount, error) {
	rows, err := s.pool.Query(ctx, `
		select `+emailAccountCols+`
		from public.email_accounts
		where organization_id = $1::uuid
		order by created_at`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []EmailAccount{}
	for rows.Next() {
		a, err := scanEmailAccount(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, a)
	}
	return items, rows.Err()
}

func (s *Store) GetEmailAccountSecrets(ctx context.Context, orgID, id string) (EmailAccountSecrets, error) {
	var out EmailAccountSecrets
	var access, refresh *string
	row := s.pool.QueryRow(ctx, `
		select `+emailAccountCols+`, access_token_enc, refresh_token_enc
		from public.email_accounts
		where organization_id = $1::uuid and id = $2::uuid`, orgID, id)
	var a EmailAccount
	err := row.Scan(&a.ID, &a.OrganizationID, &a.Provider, &a.Email, &a.DisplayName,
		&a.TokenExpiresAt, &a.Scope, &a.SyncCursor, &a.Status, &a.LastSyncedAt, &a.LastError,
		&a.HasRefreshToken, &a.CreatedAt, &a.UpdatedAt, &access, &refresh)
	if errors.Is(err, pgx.ErrNoRows) {
		return out, ErrNotFound
	}
	if err != nil {
		return out, err
	}
	if a.SyncCursor == nil {
		a.SyncCursor = map[string]any{}
	}
	out.EmailAccount = a
	if access != nil {
		out.AccessTokenEnc = *access
	}
	if refresh != nil {
		out.RefreshTokenEnc = *refresh
	}
	return out, nil
}

func (s *Store) ListSyncableEmailAccounts(ctx context.Context, orgID string) ([]EmailAccountSecrets, error) {
	rows, err := s.pool.Query(ctx, `
		select `+emailAccountCols+`, coalesce(access_token_enc, ''), refresh_token_enc
		from public.email_accounts
		where organization_id = $1::uuid and status = 'active' and refresh_token_enc is not null
		order by created_at`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []EmailAccountSecrets{}
	for rows.Next() {
		var out EmailAccountSecrets
		var a EmailAccount
		err := rows.Scan(&a.ID, &a.OrganizationID, &a.Provider, &a.Email, &a.DisplayName,
			&a.TokenExpiresAt, &a.Scope, &a.SyncCursor, &a.Status, &a.LastSyncedAt, &a.LastError,
			&a.HasRefreshToken, &a.CreatedAt, &a.UpdatedAt, &out.AccessTokenEnc, &out.RefreshTokenEnc)
		if err != nil {
			return nil, err
		}
		if a.SyncCursor == nil {
			a.SyncCursor = map[string]any{}
		}
		out.EmailAccount = a
		items = append(items, out)
	}
	return items, rows.Err()
}

func (s *Store) UpsertEmailAccount(ctx context.Context, orgID string, in EmailAccountUpsert) (EmailAccount, error) {
	a, err := scanEmailAccount(s.pool.QueryRow(ctx, `
		insert into public.email_accounts
			(organization_id, provider, email, display_name, access_token_enc, refresh_token_enc, token_expires_at, scope, status)
		values ($1::uuid, $2, $3, $4, $5, $6, $7, $8, 'active')
		on conflict (organization_id, provider, email) do update set
			display_name = coalesce(excluded.display_name, public.email_accounts.display_name),
			access_token_enc = excluded.access_token_enc,
			refresh_token_enc = coalesce(nullif(excluded.refresh_token_enc, ''), public.email_accounts.refresh_token_enc),
			token_expires_at = excluded.token_expires_at,
			scope = coalesce(excluded.scope, public.email_accounts.scope),
			status = 'active',
			last_error = null,
			updated_at = now()
		returning `+emailAccountCols,
		orgID, in.Provider, in.Email, in.DisplayName, nullIfEmpty(in.AccessTokenEnc), nullIfEmpty(in.RefreshTokenEnc),
		in.ExpiresAt, in.Scope))
	return a, err
}

func nullIfEmpty(v string) *string {
	if v == "" {
		return nil
	}
	return &v
}

func (s *Store) UpdateEmailAccountTokens(ctx context.Context, orgID, id, accessEnc string, expiresAt *time.Time, refreshEnc string) error {
	_, err := s.pool.Exec(ctx, `
		update public.email_accounts
		set access_token_enc = $3,
			token_expires_at = $4,
			refresh_token_enc = coalesce(nullif($5, ''), refresh_token_enc),
			updated_at = now()
		where organization_id = $1::uuid and id = $2::uuid`, orgID, id, accessEnc, expiresAt, refreshEnc)
	return err
}

func (s *Store) UpdateEmailAccountSync(ctx context.Context, orgID, id string, cursor map[string]any, syncedAt time.Time, status string, lastErr *string) error {
	if cursor == nil {
		cursor = map[string]any{}
	}
	_, err := s.pool.Exec(ctx, `
		update public.email_accounts
		set sync_cursor = $3::jsonb, last_synced_at = $4, status = $5, last_error = $6, updated_at = now()
		where organization_id = $1::uuid and id = $2::uuid`, orgID, id, cursor, syncedAt, status, lastErr)
	return err
}

func (s *Store) DeleteEmailAccount(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx, `delete from public.email_accounts where organization_id = $1::uuid and id = $2::uuid`, orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

const emailThreadCols = `email_threads.id::text, email_threads.organization_id::text, email_threads.account_id::text,
	email_threads.provider_thread_id, email_threads.subject, email_threads.snippet,
	email_threads.latest_message_at, email_threads.message_count, email_threads.contact_id::text,
	email_threads.company_id::text, email_threads.deal_id::text, email_threads.linked_manually,
	(select nullif(trim(c.first_name || ' ' || c.last_name), '') from public.contacts c where c.id = email_threads.contact_id),
	(select co.name from public.companies co where co.id = email_threads.company_id),
	email_threads.created_at, email_threads.updated_at`

func scanEmailThread(row pgx.Row) (EmailThread, error) {
	var t EmailThread
	err := row.Scan(&t.ID, &t.OrganizationID, &t.AccountID, &t.ProviderThreadID,
		&t.Subject, &t.Snippet, &t.LatestMessageAt, &t.MessageCount, &t.ContactID, &t.CompanyID,
		&t.DealID, &t.LinkedManually, &t.ContactName, &t.CompanyName, &t.CreatedAt, &t.UpdatedAt)
	return t, err
}

func (s *Store) EnsureEmailThread(ctx context.Context, orgID, accountID, providerThreadID string, subject, snippet *string, contactID, companyID *string) (EmailThread, error) {
	t, err := scanEmailThread(s.pool.QueryRow(ctx, `
		insert into public.email_threads
			(organization_id, account_id, provider_thread_id, subject, snippet, contact_id, company_id)
		values ($1::uuid, $2::uuid, $3, $4, $5, $6::uuid, $7::uuid)
		on conflict (account_id, provider_thread_id) do update set
			subject = coalesce(public.email_threads.subject, excluded.subject),
			snippet = coalesce(excluded.snippet, public.email_threads.snippet),
			contact_id = case when public.email_threads.linked_manually then public.email_threads.contact_id
				else coalesce(public.email_threads.contact_id, excluded.contact_id) end,
			company_id = case when public.email_threads.linked_manually then public.email_threads.company_id
				else coalesce(public.email_threads.company_id, excluded.company_id) end,
			updated_at = now()
		returning `+emailThreadCols,
		orgID, accountID, providerThreadID, subject, snippet, contactID, companyID))
	return t, err
}

func (s *Store) TouchEmailThread(ctx context.Context, orgID, threadID string, sentAt *time.Time) error {
	_, err := s.pool.Exec(ctx, `
		update public.email_threads
		set message_count = message_count + 1,
			latest_message_at = greatest(coalesce(latest_message_at, to_timestamp(0)), coalesce($3::timestamptz, to_timestamp(0))),
			updated_at = now()
		where organization_id = $1::uuid and id = $2::uuid`, orgID, threadID, sentAt)
	return err
}

func (s *Store) InsertEmailMessage(ctx context.Context, orgID string, in EmailMessageInput) (bool, error) {
	if in.ToEmails == nil {
		in.ToEmails = []string{}
	}
	if in.CcEmails == nil {
		in.CcEmails = []string{}
	}
	tag, err := s.pool.Exec(ctx, `
		insert into public.email_messages
			(organization_id, account_id, thread_id, provider_message_id, direction, from_email, from_name,
			 to_emails, cc_emails, subject, snippet, body_text, body_html, sent_at, contact_id)
		values ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14, $15::uuid)
		on conflict (account_id, provider_message_id) do nothing`,
		orgID, in.AccountID, in.ThreadID, in.ProviderMessageID, in.Direction, in.FromEmail, in.FromName,
		in.ToEmails, in.CcEmails, in.Subject, in.Snippet, in.BodyText, in.BodyHTML, in.SentAt, in.ContactID)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (s *Store) MatchContactByEmail(ctx context.Context, orgID, addr string) (contactID, companyID *string, err error) {
	if addr == "" {
		return nil, nil, nil
	}
	var cid, coid *string
	err = s.pool.QueryRow(ctx, `
		select id::text, company_id::text
		from public.contacts
		where organization_id = $1::uuid and email is not null and lower(email) = lower($2)
		limit 1`, orgID, addr).Scan(&cid, &coid)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	return cid, coid, nil
}

func (s *Store) ListEmailThreads(ctx context.Context, orgID, contactID string, limit, offset int) ([]EmailThread, error) {
	rows, err := s.pool.Query(ctx, `
		select `+emailThreadCols+`
		from public.email_threads
		where email_threads.organization_id = $1::uuid
		  and ($2 = '' or email_threads.contact_id = $2::uuid)
		order by coalesce(email_threads.latest_message_at, email_threads.created_at) desc
		limit $3 offset $4`, orgID, contactID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []EmailThread{}
	for rows.Next() {
		t, err := scanEmailThread(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, t)
	}
	return items, rows.Err()
}

func (s *Store) GetEmailThread(ctx context.Context, orgID, id string) (EmailThread, error) {
	t, err := scanEmailThread(s.pool.QueryRow(ctx, `
		select `+emailThreadCols+` from public.email_threads
		where email_threads.organization_id = $1::uuid and email_threads.id = $2::uuid`, orgID, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

const emailMessageCols = `id::text, organization_id::text, account_id::text, thread_id::text,
	provider_message_id, direction, from_email, from_name, to_emails, cc_emails, subject, snippet,
	body_text, body_html, sent_at, contact_id::text, created_at`

func scanEmailMessage(row pgx.Row) (EmailMessage, error) {
	var m EmailMessage
	var toRaw, ccRaw []byte
	err := row.Scan(&m.ID, &m.OrganizationID, &m.AccountID, &m.ThreadID,
		&m.ProviderMessageID, &m.Direction, &m.FromEmail, &m.FromName, &toRaw, &ccRaw,
		&m.Subject, &m.Snippet, &m.BodyText, &m.BodyHTML, &m.SentAt, &m.ContactID, &m.CreatedAt)
	if err != nil {
		return m, err
	}
	_ = json.Unmarshal(toRaw, &m.ToEmails)
	_ = json.Unmarshal(ccRaw, &m.CcEmails)
	if m.ToEmails == nil {
		m.ToEmails = []string{}
	}
	if m.CcEmails == nil {
		m.CcEmails = []string{}
	}
	return m, nil
}

func (s *Store) ListEmailThreadMessages(ctx context.Context, orgID, threadID string) ([]EmailMessage, error) {
	rows, err := s.pool.Query(ctx, `
		select `+emailMessageCols+`
		from public.email_messages
		where organization_id = $1::uuid and thread_id = $2::uuid
		order by sent_at asc nulls last, created_at asc`, orgID, threadID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []EmailMessage{}
	for rows.Next() {
		m, err := scanEmailMessage(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, m)
	}
	return items, rows.Err()
}

type EmailThreadLink struct {
	ContactID *string
	CompanyID *string
	DealID    *string
}

func (s *Store) LinkEmailThread(ctx context.Context, orgID, id string, link EmailThreadLink) (EmailThread, error) {
	t, err := scanEmailThread(s.pool.QueryRow(ctx, `
		update public.email_threads
		set contact_id = $3::uuid, company_id = $4::uuid, deal_id = $5::uuid, linked_manually = true, updated_at = now()
		where organization_id = $1::uuid and id = $2::uuid
		returning `+emailThreadCols, orgID, id, link.ContactID, link.CompanyID, link.DealID))
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

func (s *Store) AutoLinkEmailThread(ctx context.Context, orgID, threadID string, contactID, companyID *string) error {
	_, err := s.pool.Exec(ctx, `
		update public.email_threads
		set contact_id = coalesce(contact_id, $3::uuid),
			company_id = coalesce(company_id, $4::uuid),
			updated_at = now()
		where organization_id = $1::uuid and id = $2::uuid and linked_manually = false`, orgID, threadID, contactID, companyID)
	return err
}

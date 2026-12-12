package server

import (
	"context"
	"log/slog"
	"strings"
	"time"

	"crm/api/internal/crm"
	"crm/api/internal/email"
	"crm/api/internal/secure"
)

type EmailSyncer struct {
	store    *crm.Store
	box      *secure.Box
	registry *email.Registry
	log      *slog.Logger
	limit    int
}

func NewEmailSyncer(store *crm.Store, box *secure.Box, registry *email.Registry, log *slog.Logger) *EmailSyncer {
	return &EmailSyncer{store: store, box: box, registry: registry, log: log, limit: 20}
}

func (es *EmailSyncer) Ready() bool {
	return es != nil && es.store != nil && es.box != nil && es.registry != nil
}

type EmailSyncResult struct {
	Accounts       int      `json:"accounts"`
	MessagesSynced int      `json:"messages_synced"`
	Errors         []string `json:"errors"`
}

func (es *EmailSyncer) SyncAll(ctx context.Context, orgID string) EmailSyncResult {
	result := EmailSyncResult{Errors: []string{}}
	if !es.Ready() || orgID == "" {
		return result
	}
	accounts, err := es.store.ListSyncableEmailAccounts(ctx, orgID)
	if err != nil {
		es.log.Error("list email accounts", "error", err)
		result.Errors = append(result.Errors, err.Error())
		return result
	}
	for _, acc := range accounts {
		result.Accounts++
		synced, err := es.SyncAccount(ctx, orgID, acc)
		if err != nil {
			es.log.Error("email sync failed", "account", acc.ID, "provider", acc.Provider, "error", err)
			result.Errors = append(result.Errors, acc.Provider+": "+err.Error())
			msg := err.Error()
			_ = es.store.UpdateEmailAccountSync(ctx, orgID, acc.ID, acc.SyncCursor, time.Now().UTC(), "error", &msg)
			continue
		}
		result.MessagesSynced += synced
	}
	return result
}

func (es *EmailSyncer) SyncAccount(ctx context.Context, orgID string, acc crm.EmailAccountSecrets) (int, error) {
	provider, ok := es.registry.Get(acc.Provider)
	if !ok {
		return 0, email.ErrUnknownProvider
	}
	if !provider.Configured() {
		return 0, email.ErrNotConfigured
	}
	if strings.TrimSpace(acc.RefreshTokenEnc) == "" {
		return 0, email.ErrNotConfigured
	}

	access, err := es.accessToken(ctx, orgID, provider, acc)
	if err != nil {
		return 0, err
	}

	messages, cursor, err := provider.Fetch(ctx, access, acc.Email, acc.SyncCursor, es.limit)
	if err != nil {
		return 0, err
	}

	synced := 0
	for _, m := range messages {
		matchAddr := m.FromEmail
		if m.Direction == "outbound" && len(m.ToEmails) > 0 {
			matchAddr = m.ToEmails[0]
		}
		contactID, companyID, err := es.store.MatchContactByEmail(ctx, orgID, matchAddr)
		if err != nil {
			return synced, err
		}
		thread, err := es.store.EnsureEmailThread(ctx, orgID, acc.ID, m.ProviderThreadID,
			strPtr(m.Subject), strPtr(m.Snippet), contactID, companyID)
		if err != nil {
			return synced, err
		}
		created, err := es.store.InsertEmailMessage(ctx, orgID, crm.EmailMessageInput{
			AccountID:         acc.ID,
			ThreadID:          thread.ID,
			ProviderMessageID: m.ProviderMessageID,
			Direction:         m.Direction,
			FromEmail:         strPtr(m.FromEmail),
			FromName:          strPtr(m.FromName),
			ToEmails:          m.ToEmails,
			CcEmails:          m.CcEmails,
			Subject:           strPtr(m.Subject),
			Snippet:           strPtr(m.Snippet),
			BodyText:          strPtr(m.BodyText),
			BodyHTML:          strPtr(m.BodyHTML),
			SentAt:            timePtr(m.SentAt),
			ContactID:         contactID,
		})
		if err != nil {
			return synced, err
		}
		if !created {
			continue
		}
		synced++
		if err := es.store.TouchEmailThread(ctx, orgID, thread.ID, timePtr(m.SentAt)); err != nil {
			return synced, err
		}
		if contactID != nil {
			if err := es.store.AutoLinkEmailThread(ctx, orgID, thread.ID, contactID, companyID); err != nil {
				return synced, err
			}
		}
	}

	now := time.Now().UTC()
	return synced, es.store.UpdateEmailAccountSync(ctx, orgID, acc.ID, cursor, now, "active", nil)
}

func (es *EmailSyncer) accessToken(ctx context.Context, orgID string, provider email.Provider, acc crm.EmailAccountSecrets) (string, error) {
	if acc.AccessTokenEnc != "" && acc.TokenExpiresAt != nil && acc.TokenExpiresAt.After(time.Now().Add(2*time.Minute)) {
		if token, err := es.box.Decrypt(acc.AccessTokenEnc); err == nil && token != "" {
			return token, nil
		}
	}

	refresh, err := es.box.Decrypt(acc.RefreshTokenEnc)
	if err != nil {
		return "", err
	}
	tok, err := provider.Refresh(ctx, refresh)
	if err != nil {
		return "", err
	}
	if tok.AccessToken == "" {
		return "", email.ErrNotConfigured
	}
	accessEnc, err := es.box.Encrypt(tok.AccessToken)
	if err != nil {
		return "", err
	}
	refreshEnc := ""
	if tok.RefreshToken != "" {
		if enc, err := es.box.Encrypt(tok.RefreshToken); err == nil {
			refreshEnc = enc
		}
	}
	var expires *time.Time
	if !tok.ExpiresAt.IsZero() {
		expires = &tok.ExpiresAt
	}
	if err := es.store.UpdateEmailAccountTokens(ctx, orgID, acc.ID, accessEnc, expires, refreshEnc); err != nil {
		es.log.Warn("persist refreshed token", "account", acc.ID, "error", err)
	}
	return tok.AccessToken, nil
}

func strPtr(v string) *string {
	if v == "" {
		return nil
	}
	return &v
}

func timePtr(t time.Time) *time.Time {
	if t.IsZero() {
		return nil
	}
	return &t
}

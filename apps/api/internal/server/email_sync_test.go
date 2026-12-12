package server

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"crm/api/internal/crm"
	"crm/api/internal/email"
	"crm/api/internal/secure"
)

type fakeProvider struct {
	msgs []email.Message
}

func (f *fakeProvider) Name() string                  { return "gmail" }
func (f *fakeProvider) Configured() bool              { return true }
func (f *fakeProvider) AuthURL(string, string) string { return "" }
func (f *fakeProvider) Exchange(context.Context, string, string) (email.Token, error) {
	return email.Token{}, nil
}
func (f *fakeProvider) Refresh(context.Context, string) (email.Token, error) {
	return email.Token{AccessToken: "access", ExpiresAt: time.Now().Add(time.Hour)}, nil
}
func (f *fakeProvider) Profile(context.Context, string) (email.Profile, error) {
	return email.Profile{Email: "sync@test.local"}, nil
}
func (f *fakeProvider) Fetch(_ context.Context, _ string, _ string, _ map[string]any, _ int) ([]email.Message, map[string]any, error) {
	return f.msgs, map[string]any{"after": 100}, nil
}

func TestEmailSyncerPipeline(t *testing.T) {
	dsn := os.Getenv("CRM_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("CRM_TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatalf("pool: %v", err)
	}
	defer pool.Close()
	store := crm.NewStore(pool)
	orgID, err := crm.ResolveOrgID(ctx, pool)
	if err != nil {
		t.Fatalf("resolve org: %v", err)
	}

	suffix := time.Now().UnixNano()
	contactEmail := fmt.Sprintf("jane+%d@acme.test", suffix)
	if _, err := pool.Exec(ctx,
		`insert into public.contacts (organization_id, first_name, last_name, email) values ($1::uuid, 'Jane', 'Doe', $2)`,
		orgID, contactEmail); err != nil {
		t.Fatalf("insert contact: %v", err)
	}

	box, err := secure.NewBox("MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")
	if err != nil {
		t.Fatalf("box: %v", err)
	}
	refreshEnc, err := box.Encrypt("refresh-token")
	if err != nil {
		t.Fatalf("encrypt: %v", err)
	}
	providerEmail := fmt.Sprintf("sync+%d@test.local", suffix)
	account, err := store.UpsertEmailAccount(ctx, orgID, crm.EmailAccountUpsert{
		Provider:        "gmail",
		Email:           providerEmail,
		RefreshTokenEnc: refreshEnc,
	})
	if err != nil {
		t.Fatalf("upsert account: %v", err)
	}
	defer store.DeleteEmailAccount(ctx, orgID, account.ID)

	now := time.Now().UTC()
	inboundThread := fmt.Sprintf("th-in-%d", suffix)
	provider := &fakeProvider{msgs: []email.Message{
		{
			ProviderMessageID: fmt.Sprintf("msg-in-%d", suffix),
			ProviderThreadID:  inboundThread,
			Direction:         "inbound",
			FromEmail:         contactEmail,
			FromName:          "Jane Doe",
			ToEmails:          []string{providerEmail},
			Subject:           "Hello",
			Snippet:           "hi there",
			BodyText:          "hi there",
			SentAt:            now,
		},
		{
			ProviderMessageID: fmt.Sprintf("msg-out-%d", suffix),
			ProviderThreadID:  fmt.Sprintf("th-out-%d", suffix),
			Direction:         "outbound",
			FromEmail:         providerEmail,
			ToEmails:          []string{contactEmail},
			Subject:           "Re: Hello",
			Snippet:           "thanks",
			BodyText:          "thanks",
			SentAt:            now.Add(time.Minute),
		},
	}}
	syncer := NewEmailSyncer(store, box, email.NewRegistry(provider), slog.New(slog.NewTextHandler(os.Stdout, nil)))

	first := syncer.SyncAll(ctx, orgID)
	if len(first.Errors) > 0 {
		t.Fatalf("sync errors: %v", first.Errors)
	}
	if first.MessagesSynced != 2 {
		t.Fatalf("first sync messages = %d want 2", first.MessagesSynced)
	}

	threads, err := store.ListEmailThreads(ctx, orgID, "", 100, 0)
	if err != nil {
		t.Fatalf("list threads: %v", err)
	}
	var found crm.EmailThread
	ok := false
	for _, th := range threads {
		if th.ProviderThreadID == inboundThread {
			found, ok = th, true
			break
		}
	}
	if !ok {
		t.Fatal("inbound thread not found")
	}
	if found.ContactID == nil {
		t.Fatal("inbound thread not auto-linked to contact")
	}
	if found.MessageCount != 1 {
		t.Fatalf("message_count = %d want 1", found.MessageCount)
	}
	msgs, err := store.ListEmailThreadMessages(ctx, orgID, found.ID)
	if err != nil {
		t.Fatalf("list messages: %v", err)
	}
	if len(msgs) != 1 {
		t.Fatalf("thread messages = %d want 1", len(msgs))
	}

	second := syncer.SyncAll(ctx, orgID)
	if second.MessagesSynced != 0 {
		t.Fatalf("second sync messages = %d want 0 (dedupe)", second.MessagesSynced)
	}
}

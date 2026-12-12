package crm

import "time"

type EmailAccount struct {
	ID              string         `json:"id"`
	OrganizationID  string         `json:"organization_id"`
	Provider        string         `json:"provider"`
	Email           string         `json:"email"`
	DisplayName     *string        `json:"display_name"`
	TokenExpiresAt  *time.Time     `json:"token_expires_at"`
	Scope           *string        `json:"scope"`
	SyncCursor      map[string]any `json:"sync_cursor"`
	Status          string         `json:"status"`
	LastSyncedAt    *time.Time     `json:"last_synced_at"`
	LastError       *string        `json:"last_error"`
	HasRefreshToken bool           `json:"has_refresh_token"`
	CreatedAt       time.Time      `json:"created_at"`
	UpdatedAt       time.Time      `json:"updated_at"`
}

// EmailAccountSecrets carries the encrypted tokens; callers decrypt with secure.Box.
type EmailAccountSecrets struct {
	EmailAccount
	AccessTokenEnc  string
	RefreshTokenEnc string
}

// EmailAccountUpsert stores already-encrypted tokens.
type EmailAccountUpsert struct {
	Provider        string
	Email           string
	DisplayName     *string
	AccessTokenEnc  string
	RefreshTokenEnc string
	ExpiresAt       *time.Time
	Scope           *string
}

type EmailThread struct {
	ID               string     `json:"id"`
	OrganizationID   string     `json:"organization_id"`
	AccountID        string     `json:"account_id"`
	ProviderThreadID string     `json:"provider_thread_id"`
	Subject          *string    `json:"subject"`
	Snippet          *string    `json:"snippet"`
	LatestMessageAt  *time.Time `json:"latest_message_at"`
	MessageCount     int        `json:"message_count"`
	ContactID        *string    `json:"contact_id"`
	CompanyID        *string    `json:"company_id"`
	DealID           *string    `json:"deal_id"`
	LinkedManually   bool       `json:"linked_manually"`
	ContactName      *string    `json:"contact_name,omitempty"`
	CompanyName      *string    `json:"company_name,omitempty"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
}

type EmailMessage struct {
	ID                string     `json:"id"`
	OrganizationID    string     `json:"organization_id"`
	AccountID         string     `json:"account_id"`
	ThreadID          string     `json:"thread_id"`
	ProviderMessageID string     `json:"provider_message_id"`
	Direction         string     `json:"direction"`
	FromEmail         *string    `json:"from_email"`
	FromName          *string    `json:"from_name"`
	ToEmails          []string   `json:"to_emails"`
	CcEmails          []string   `json:"cc_emails"`
	Subject           *string    `json:"subject"`
	Snippet           *string    `json:"snippet"`
	BodyText          *string    `json:"body_text"`
	BodyHTML          *string    `json:"body_html"`
	SentAt            *time.Time `json:"sent_at"`
	ContactID         *string    `json:"contact_id"`
	CreatedAt         time.Time  `json:"created_at"`
}

type EmailMessageInput struct {
	AccountID         string
	ThreadID          string
	ProviderMessageID string
	Direction         string
	FromEmail         *string
	FromName          *string
	ToEmails          []string
	CcEmails          []string
	Subject           *string
	Snippet           *string
	BodyText          *string
	BodyHTML          *string
	SentAt            *time.Time
	ContactID         *string
}

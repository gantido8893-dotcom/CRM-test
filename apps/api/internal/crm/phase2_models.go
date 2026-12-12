package crm

import "time"

type Job struct {
	ID        int64
	Type      string
	Payload   []byte
	RunAt     time.Time
	Status    string
	Attempts  int
	LastError *string
	DedupeKey *string
}

type OutboxEvent struct {
	ID             int64
	EventType      string
	RecordType     string
	RecordID       *string
	OrganizationID string
	Payload        []byte
	CreatedAt      time.Time
}

type EmailTemplate struct {
	ID             string    `json:"id"`
	OrganizationID string    `json:"organization_id"`
	Name           string    `json:"name"`
	Subject        string    `json:"subject"`
	Body           string    `json:"body"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type EmailTemplateInput struct {
	Name    string `json:"name"`
	Subject string `json:"subject"`
	Body    string `json:"body"`
}

type AutomationRule struct {
	ID             string         `json:"id"`
	OrganizationID string         `json:"organization_id"`
	Name           string         `json:"name"`
	Enabled        bool           `json:"enabled"`
	TriggerType    string         `json:"trigger_type"`
	TriggerConfig  map[string]any `json:"trigger_config"`
	Conditions     []any          `json:"conditions"`
	Actions        []any          `json:"actions"`
	CreatedAt      time.Time      `json:"created_at"`
	UpdatedAt      time.Time      `json:"updated_at"`
}

type AutomationRuleInput struct {
	Name          string         `json:"name"`
	Enabled       bool           `json:"enabled"`
	TriggerType   string         `json:"trigger_type"`
	TriggerConfig map[string]any `json:"trigger_config"`
	Conditions    []any          `json:"conditions"`
	Actions       []any          `json:"actions"`
}

type AutomationRun struct {
	ID             int64          `json:"id"`
	OrganizationID string         `json:"organization_id"`
	RuleID         *string        `json:"rule_id"`
	EventID        *int64         `json:"event_id"`
	Status         string         `json:"status"`
	IdempotencyKey *string        `json:"idempotency_key"`
	Input          map[string]any `json:"input"`
	Result         map[string]any `json:"result"`
	Error          *string        `json:"error"`
	CreatedAt      time.Time      `json:"created_at"`
	UpdatedAt      time.Time      `json:"updated_at"`
}

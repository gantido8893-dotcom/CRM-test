package crm

import (
	"errors"
	"time"
)

var ErrNotFound = errors.New("not found")

type Company struct {
	ID             string    `json:"id"`
	OrganizationID string    `json:"organization_id"`
	Name           string    `json:"name"`
	Domain         *string   `json:"domain"`
	Industry       *string   `json:"industry"`
	Size           *string   `json:"size"`
	OwnerID        *string   `json:"owner_id"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type CompanyInput struct {
	Name     string  `json:"name"`
	Domain   *string `json:"domain"`
	Industry *string `json:"industry"`
	Size     *string `json:"size"`
	OwnerID  *string `json:"owner_id"`
}

type Contact struct {
	ID             string    `json:"id"`
	OrganizationID string    `json:"organization_id"`
	CompanyID      *string   `json:"company_id"`
	FirstName      string    `json:"first_name"`
	LastName       string    `json:"last_name"`
	Email          *string   `json:"email"`
	Phone          *string   `json:"phone"`
	Title          *string   `json:"title"`
	OwnerID        *string   `json:"owner_id"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type ContactInput struct {
	FirstName string  `json:"first_name"`
	LastName  string  `json:"last_name"`
	Email     *string `json:"email"`
	Phone     *string `json:"phone"`
	Title     *string `json:"title"`
	CompanyID *string `json:"company_id"`
	OwnerID   *string `json:"owner_id"`
}

type Stage struct {
	ID          string `json:"id"`
	PipelineID  string `json:"pipeline_id"`
	Name        string `json:"name"`
	Position    int    `json:"position"`
	Probability int    `json:"probability"`
}

type Pipeline struct {
	ID             string  `json:"id"`
	OrganizationID string  `json:"organization_id"`
	Name           string  `json:"name"`
	IsDefault      bool    `json:"is_default"`
	Stages         []Stage `json:"stages"`
}

type Deal struct {
	ID                string     `json:"id"`
	OrganizationID    string     `json:"organization_id"`
	CompanyID         *string    `json:"company_id"`
	ContactID         *string    `json:"contact_id"`
	PipelineID        *string    `json:"pipeline_id"`
	StageID           *string    `json:"stage_id"`
	Name              string     `json:"name"`
	Amount            float64    `json:"amount"`
	Currency          string     `json:"currency"`
	Probability       int        `json:"probability"`
	ExpectedCloseDate *time.Time `json:"expected_close_date"`
	OwnerID           *string    `json:"owner_id"`
	Status            string     `json:"status"`
	ClosedAt          *time.Time `json:"closed_at"`
	LostReason        *string    `json:"lost_reason"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

type DealInput struct {
	Name              string     `json:"name"`
	CompanyID         *string    `json:"company_id"`
	ContactID         *string    `json:"contact_id"`
	PipelineID        *string    `json:"pipeline_id"`
	StageID           *string    `json:"stage_id"`
	Amount            float64    `json:"amount"`
	Currency          string     `json:"currency"`
	Probability       int        `json:"probability"`
	ExpectedCloseDate *time.Time `json:"expected_close_date"`
	OwnerID           *string    `json:"owner_id"`
	Status            string     `json:"status"`
	LostReason        *string    `json:"lost_reason"`
}

type Activity struct {
	ID             string     `json:"id"`
	OrganizationID string     `json:"organization_id"`
	Type           string     `json:"type"`
	Subject        string     `json:"subject"`
	Body           *string    `json:"body"`
	DueAt          *time.Time `json:"due_at"`
	CompletedAt    *time.Time `json:"completed_at"`
	RelatedType    *string    `json:"related_type"`
	RelatedID      *string    `json:"related_id"`
	OwnerID        *string    `json:"owner_id"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

type ActivityInput struct {
	Type        string     `json:"type"`
	Subject     string     `json:"subject"`
	Body        *string    `json:"body"`
	DueAt       *time.Time `json:"due_at"`
	CompletedAt *time.Time `json:"completed_at"`
	RelatedType *string    `json:"related_type"`
	RelatedID   *string    `json:"related_id"`
	OwnerID     *string    `json:"owner_id"`
}

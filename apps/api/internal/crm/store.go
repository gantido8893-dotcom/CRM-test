package crm

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Store struct {
	pool *pgxpool.Pool
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

func ResolveOrgID(ctx context.Context, pool *pgxpool.Pool) (string, error) {
	var id string
	err := pool.QueryRow(ctx, `select id::text from public.org_settings order by created_at limit 1`).Scan(&id)
	return id, err
}

func (s *Store) GetUserRole(ctx context.Context, userID string) (string, string, error) {
	var role, email string
	err := s.pool.QueryRow(ctx,
		`select role, coalesce(email, '') from public.users where id = $1::uuid`,
		userID,
	).Scan(&role, &email)
	return role, email, err
}

const companyCols = `id::text, organization_id::text, name, domain, industry, size, owner_id::text, created_at, updated_at`

func (s *Store) ListCompanies(ctx context.Context, orgID, search string, limit, offset int) ([]Company, error) {
	rows, err := s.pool.Query(ctx, `
		select `+companyCols+`
		from public.companies
		where organization_id = $1::uuid
		  and ($2 = '' or name ilike '%' || $2 || '%' or coalesce(domain, '') ilike '%' || $2 || '%')
		order by created_at desc
		limit $3 offset $4`, orgID, search, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := []Company{}
	for rows.Next() {
		var c Company
		if err := rows.Scan(&c.ID, &c.OrganizationID, &c.Name, &c.Domain, &c.Industry, &c.Size, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt); err != nil {
			return nil, err
		}
		items = append(items, c)
	}
	return items, rows.Err()
}

func (s *Store) GetCompany(ctx context.Context, orgID, id string) (Company, error) {
	var c Company
	err := s.pool.QueryRow(ctx,
		`select `+companyCols+` from public.companies where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id,
	).Scan(&c.ID, &c.OrganizationID, &c.Name, &c.Domain, &c.Industry, &c.Size, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotFound
	}
	return c, err
}

func (s *Store) CreateCompany(ctx context.Context, orgID string, in CompanyInput) (Company, error) {
	var c Company
	err := s.pool.QueryRow(ctx, `
		insert into public.companies (organization_id, name, domain, industry, size, owner_id)
		values ($1::uuid, $2, $3, $4, $5, $6::uuid)
		returning `+companyCols,
		orgID, in.Name, in.Domain, in.Industry, in.Size, in.OwnerID,
	).Scan(&c.ID, &c.OrganizationID, &c.Name, &c.Domain, &c.Industry, &c.Size, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt)
	return c, err
}

func (s *Store) UpdateCompany(ctx context.Context, orgID, id string, in CompanyInput) (Company, error) {
	var c Company
	err := s.pool.QueryRow(ctx, `
		update public.companies
		set name = $3, domain = $4, industry = $5, size = $6, owner_id = $7::uuid
		where organization_id = $1::uuid and id = $2::uuid
		returning `+companyCols,
		orgID, id, in.Name, in.Domain, in.Industry, in.Size, in.OwnerID,
	).Scan(&c.ID, &c.OrganizationID, &c.Name, &c.Domain, &c.Industry, &c.Size, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotFound
	}
	return c, err
}

func (s *Store) DeleteCompany(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx,
		`delete from public.companies where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

const contactCols = `id::text, organization_id::text, company_id::text, first_name, last_name, email, phone, title, owner_id::text, created_at, updated_at`

func (s *Store) ListContacts(ctx context.Context, orgID, search, companyID string, limit, offset int) ([]Contact, error) {
	rows, err := s.pool.Query(ctx, `
		select `+contactCols+`
		from public.contacts
		where organization_id = $1::uuid
		  and ($2 = '' or first_name ilike '%' || $2 || '%' or last_name ilike '%' || $2 || '%' or coalesce(email, '') ilike '%' || $2 || '%')
		  and ($3 = '' or company_id = $3::uuid)
		order by created_at desc
		limit $4 offset $5`, orgID, search, companyID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := []Contact{}
	for rows.Next() {
		var c Contact
		if err := rows.Scan(&c.ID, &c.OrganizationID, &c.CompanyID, &c.FirstName, &c.LastName, &c.Email, &c.Phone, &c.Title, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt); err != nil {
			return nil, err
		}
		items = append(items, c)
	}
	return items, rows.Err()
}

func (s *Store) GetContact(ctx context.Context, orgID, id string) (Contact, error) {
	var c Contact
	err := s.pool.QueryRow(ctx,
		`select `+contactCols+` from public.contacts where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id,
	).Scan(&c.ID, &c.OrganizationID, &c.CompanyID, &c.FirstName, &c.LastName, &c.Email, &c.Phone, &c.Title, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotFound
	}
	return c, err
}

func (s *Store) CreateContact(ctx context.Context, orgID string, in ContactInput) (Contact, error) {
	var c Contact
	err := s.pool.QueryRow(ctx, `
		insert into public.contacts (organization_id, company_id, first_name, last_name, email, phone, title, owner_id)
		values ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8::uuid)
		returning `+contactCols,
		orgID, in.CompanyID, in.FirstName, in.LastName, in.Email, in.Phone, in.Title, in.OwnerID,
	).Scan(&c.ID, &c.OrganizationID, &c.CompanyID, &c.FirstName, &c.LastName, &c.Email, &c.Phone, &c.Title, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt)
	return c, err
}

func (s *Store) UpdateContact(ctx context.Context, orgID, id string, in ContactInput) (Contact, error) {
	var c Contact
	err := s.pool.QueryRow(ctx, `
		update public.contacts
		set company_id = $3::uuid, first_name = $4, last_name = $5, email = $6, phone = $7, title = $8, owner_id = $9::uuid
		where organization_id = $1::uuid and id = $2::uuid
		returning `+contactCols,
		orgID, id, in.CompanyID, in.FirstName, in.LastName, in.Email, in.Phone, in.Title, in.OwnerID,
	).Scan(&c.ID, &c.OrganizationID, &c.CompanyID, &c.FirstName, &c.LastName, &c.Email, &c.Phone, &c.Title, &c.OwnerID, &c.CreatedAt, &c.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotFound
	}
	return c, err
}

func (s *Store) DeleteContact(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx,
		`delete from public.contacts where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

const dealCols = `id::text, organization_id::text, company_id::text, contact_id::text, pipeline_id::text, stage_id::text, name, amount, currency, probability, expected_close_date, owner_id::text, status, closed_at, lost_reason, created_at, updated_at`

func (s *Store) ListDeals(ctx context.Context, orgID, status, stageID string, limit, offset int) ([]Deal, error) {
	rows, err := s.pool.Query(ctx, `
		select `+dealCols+`
		from public.deals
		where organization_id = $1::uuid
		  and ($2 = '' or status = $2)
		  and ($3 = '' or stage_id = $3::uuid)
		order by created_at desc
		limit $4 offset $5`, orgID, status, stageID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := []Deal{}
	for rows.Next() {
		var d Deal
		if err := rows.Scan(&d.ID, &d.OrganizationID, &d.CompanyID, &d.ContactID, &d.PipelineID, &d.StageID, &d.Name, &d.Amount, &d.Currency, &d.Probability, &d.ExpectedCloseDate, &d.OwnerID, &d.Status, &d.ClosedAt, &d.LostReason, &d.CreatedAt, &d.UpdatedAt); err != nil {
			return nil, err
		}
		items = append(items, d)
	}
	return items, rows.Err()
}

func (s *Store) GetDeal(ctx context.Context, orgID, id string) (Deal, error) {
	var d Deal
	err := s.pool.QueryRow(ctx,
		`select `+dealCols+` from public.deals where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id,
	).Scan(&d.ID, &d.OrganizationID, &d.CompanyID, &d.ContactID, &d.PipelineID, &d.StageID, &d.Name, &d.Amount, &d.Currency, &d.Probability, &d.ExpectedCloseDate, &d.OwnerID, &d.Status, &d.ClosedAt, &d.LostReason, &d.CreatedAt, &d.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return d, ErrNotFound
	}
	return d, err
}

func (s *Store) CreateDeal(ctx context.Context, orgID string, in DealInput) (Deal, error) {
	var d Deal
	err := s.pool.QueryRow(ctx, `
		insert into public.deals (
			organization_id, company_id, contact_id, pipeline_id, stage_id, name, amount,
			currency, probability, expected_close_date, owner_id, status, closed_at, lost_reason
		)
		values (
			$1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7,
			$8, $9, $10::date, $11::uuid, $12,
			case when $12 in ('won', 'lost') then now() else null end, $13
		)
		returning `+dealCols,
		orgID, in.CompanyID, in.ContactID, in.PipelineID, in.StageID, in.Name, in.Amount,
		in.Currency, in.Probability, in.ExpectedCloseDate, in.OwnerID, in.Status, in.LostReason,
	).Scan(&d.ID, &d.OrganizationID, &d.CompanyID, &d.ContactID, &d.PipelineID, &d.StageID, &d.Name, &d.Amount, &d.Currency, &d.Probability, &d.ExpectedCloseDate, &d.OwnerID, &d.Status, &d.ClosedAt, &d.LostReason, &d.CreatedAt, &d.UpdatedAt)
	return d, err
}

func (s *Store) UpdateDeal(ctx context.Context, orgID, id string, in DealInput) (Deal, error) {
	var d Deal
	err := s.pool.QueryRow(ctx, `
		update public.deals
		set company_id = $3::uuid, contact_id = $4::uuid, pipeline_id = $5::uuid, stage_id = $6::uuid,
		    name = $7, amount = $8, currency = $9, probability = $10, expected_close_date = $11::date,
		    owner_id = $12::uuid, status = $13,
		    closed_at = case when $13 = 'open' then null else coalesce(closed_at, now()) end,
		    lost_reason = $14
		where organization_id = $1::uuid and id = $2::uuid
		returning `+dealCols,
		orgID, id, in.CompanyID, in.ContactID, in.PipelineID, in.StageID, in.Name, in.Amount,
		in.Currency, in.Probability, in.ExpectedCloseDate, in.OwnerID, in.Status, in.LostReason,
	).Scan(&d.ID, &d.OrganizationID, &d.CompanyID, &d.ContactID, &d.PipelineID, &d.StageID, &d.Name, &d.Amount, &d.Currency, &d.Probability, &d.ExpectedCloseDate, &d.OwnerID, &d.Status, &d.ClosedAt, &d.LostReason, &d.CreatedAt, &d.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return d, ErrNotFound
	}
	return d, err
}

func (s *Store) DeleteDeal(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx,
		`delete from public.deals where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

const activityCols = `id::text, organization_id::text, type, subject, body, due_at, completed_at, related_type, related_id::text, owner_id::text, created_at, updated_at`

func (s *Store) ListActivities(ctx context.Context, orgID, relatedType, relatedID string, limit, offset int) ([]Activity, error) {
	rows, err := s.pool.Query(ctx, `
		select `+activityCols+`
		from public.activities
		where organization_id = $1::uuid
		  and ($2 = '' or related_type = $2)
		  and ($3 = '' or related_id = $3::uuid)
		order by created_at desc
		limit $4 offset $5`, orgID, relatedType, relatedID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := []Activity{}
	for rows.Next() {
		var a Activity
		if err := rows.Scan(&a.ID, &a.OrganizationID, &a.Type, &a.Subject, &a.Body, &a.DueAt, &a.CompletedAt, &a.RelatedType, &a.RelatedID, &a.OwnerID, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, err
		}
		items = append(items, a)
	}
	return items, rows.Err()
}

func (s *Store) GetActivity(ctx context.Context, orgID, id string) (Activity, error) {
	var a Activity
	err := s.pool.QueryRow(ctx,
		`select `+activityCols+` from public.activities where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id,
	).Scan(&a.ID, &a.OrganizationID, &a.Type, &a.Subject, &a.Body, &a.DueAt, &a.CompletedAt, &a.RelatedType, &a.RelatedID, &a.OwnerID, &a.CreatedAt, &a.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return a, ErrNotFound
	}
	return a, err
}

func (s *Store) CreateActivity(ctx context.Context, orgID string, in ActivityInput) (Activity, error) {
	var a Activity
	err := s.pool.QueryRow(ctx, `
		insert into public.activities (organization_id, type, subject, body, due_at, completed_at, related_type, related_id, owner_id)
		values ($1::uuid, $2, $3, $4, $5, $6, $7, $8::uuid, $9::uuid)
		returning `+activityCols,
		orgID, in.Type, in.Subject, in.Body, in.DueAt, in.CompletedAt, in.RelatedType, in.RelatedID, in.OwnerID,
	).Scan(&a.ID, &a.OrganizationID, &a.Type, &a.Subject, &a.Body, &a.DueAt, &a.CompletedAt, &a.RelatedType, &a.RelatedID, &a.OwnerID, &a.CreatedAt, &a.UpdatedAt)
	return a, err
}

func (s *Store) UpdateActivity(ctx context.Context, orgID, id string, in ActivityInput) (Activity, error) {
	var a Activity
	err := s.pool.QueryRow(ctx, `
		update public.activities
		set type = $3, subject = $4, body = $5, due_at = $6, completed_at = $7,
		    related_type = $8, related_id = $9::uuid, owner_id = $10::uuid
		where organization_id = $1::uuid and id = $2::uuid
		returning `+activityCols,
		orgID, id, in.Type, in.Subject, in.Body, in.DueAt, in.CompletedAt, in.RelatedType, in.RelatedID, in.OwnerID,
	).Scan(&a.ID, &a.OrganizationID, &a.Type, &a.Subject, &a.Body, &a.DueAt, &a.CompletedAt, &a.RelatedType, &a.RelatedID, &a.OwnerID, &a.CreatedAt, &a.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return a, ErrNotFound
	}
	return a, err
}

func (s *Store) DeleteActivity(ctx context.Context, orgID, id string) error {
	tag, err := s.pool.Exec(ctx,
		`delete from public.activities where organization_id = $1::uuid and id = $2::uuid`,
		orgID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ListPipelines(ctx context.Context, orgID string) ([]Pipeline, error) {
	rows, err := s.pool.Query(ctx, `
		select id::text, organization_id::text, name, is_default
		from public.pipelines
		where organization_id = $1::uuid
		order by is_default desc, created_at`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	pipelines := []Pipeline{}
	byID := map[string]int{}
	for rows.Next() {
		var p Pipeline
		if err := rows.Scan(&p.ID, &p.OrganizationID, &p.Name, &p.IsDefault); err != nil {
			return nil, err
		}
		p.Stages = []Stage{}
		byID[p.ID] = len(pipelines)
		pipelines = append(pipelines, p)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	stageRows, err := s.pool.Query(ctx, `
		select id::text, pipeline_id::text, name, position, probability
		from public.stages
		where pipeline_id in (select id from public.pipelines where organization_id = $1::uuid)
		order by position`, orgID)
	if err != nil {
		return nil, err
	}
	defer stageRows.Close()

	for stageRows.Next() {
		var st Stage
		if err := stageRows.Scan(&st.ID, &st.PipelineID, &st.Name, &st.Position, &st.Probability); err != nil {
			return nil, err
		}
		if idx, ok := byID[st.PipelineID]; ok {
			pipelines[idx].Stages = append(pipelines[idx].Stages, st)
		}
	}
	return pipelines, stageRows.Err()
}

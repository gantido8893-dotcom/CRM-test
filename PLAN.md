# CRM Platform — Build Plan (v1, $0 prototype)

A focused, single-company CRM that is simpler than Zoho but keeps the features that
matter: contacts/companies, a deals pipeline, activities/tasks, email reminders,
workflow automation, reporting + sales forecasting, and Gmail/Outlook sync.
Built as a low-cost, fully working prototype for self-use first, then production.

## 0. Locked decisions

| Topic | Decision |
|---|---|
| Audience | Single-company internal, SaaS-ready schema (`organization_id` everywhere) |
| Frontend | Next.js (App Router) + React + TypeScript on **Vercel Hobby** |
| Backend | **Go sole API** (React never touches the DB directly) |
| Data/Auth/Storage | **Supabase Free** (Postgres + Auth + Storage) |
| Hosting | **Render Free** web service (Docker), single binary |
| Jobs | **Supabase pg_cron + pg_net** calling Go `/internal/cron/*`, Postgres `jobs` table |
| Auth | Supabase Auth: **Google OAuth + email/password with confirm-email** |
| Sending email | **Gmail SMTP** (`smtp.gmail.com`) for now; Resend + own domain later |
| Currency | **PHP and USD**, per-record; totals kept **strictly separate** (no FX conversion) |
| Build budget | **$0** (optional domain excluded) |

## 1. Architecture

```
Browser
  |  HTTPS
  v
Next.js on Vercel  --REST (Supabase JWT)-->  Go API on Render (Docker)
                                               |
                                               +--> Supabase Postgres (data)
                                               +--> Supabase Auth (JWKS verify)
                                               +--> Gmail SMTP (outbound mail)
                                               +--> Gmail API (Phase 4 sync, OAuth)

Supabase pg_cron --pg_net HTTPS + Vault secret--> Go /internal/cron/tick
```

- Go verifies the Supabase JWT via JWKS, enforces RBAC, and talks to Postgres with a
  server-side role.
- Supabase Row Level Security stays enabled, deny-all for anon as defense-in-depth.
- Every table carries `organization_id` so multi-tenant SaaS is possible later without
  a schema rewrite (single org for now).

## 2. Free-tier topology and constraints

| Service | Limits to design around |
|---|---|
| Vercel Hobby | Free for personal/non-commercial use |
| Render Free | Sleeps after 15 min idle (~1 min cold start), 750 instance hours/month, occasional restarts |
| Supabase Free | 500 MB DB, 1 GB storage, project **pauses after 7 days of inactivity** |
| pg_cron / pg_net | Free; runs inside Supabase on a schedule |
| Gmail SMTP | ~500 recipients/day; requires Google **App Password** (2FA enabled) |

Consequences:
- Reminders/automation fire on the next cron tick (up to ~1–5 min latency), not instantly.
- Jobs must be idempotent; Render may restart services.
- If unused >7 days, resume the Supabase project manually in the dashboard.
- 100–500 emails/day is plenty for self-use but not bulk sending.

## 3. Repository layout (monorepo)

```
crm/
├─ apps/
│  ├─ web/                  # Next.js frontend
│  └─ api/                  # Go API + cron tick handler
│     ├─ cmd/api/           # HTTP server entrypoint
│     ├─ internal/
│     │  ├─ auth/           # JWT/JWKS verification, RBAC middleware
│     │  ├─ contacts/ companies/ deals/ activities/
│     │  ├─ automation/     # rule engine
│     │  ├─ reporting/      # forecasts and aggregates
│     │  ├─ email/          # Gmail SMTP sender + Gmail API sync
│     │  ├─ jobs/           # Postgres-backed queue, cron tick
│     │  └─ db/             # pgx pool, sqlc-generated queries
│     ├─ migrations/        # SQL migrations
│     └─ Dockerfile         # multi-stage -> distroless
├─ packages/
│  └─ shared/               # generated OpenAPI client + TS types
├─ docker-compose.yml       # local Postgres for development
├─ .github/workflows/       # CI/CD
└─ PLAN.md
```

## 4. Data model (Supabase Postgres)

All tables carry `id`, `organization_id`, `created_at`, `updated_at`.

- **users** — mirror of `auth.users` via trigger; `role` = admin | manager | rep.
- **org_settings** — default currency, company info.
- **companies** — name, domain, industry, size, owner_id.
- **contacts** — name, email(s), phone, title, company_id, owner_id.
- **pipelines** / **stages** — ordered stages with `probability`.
- **deals** — company_id, contact_id, pipeline_id, stage_id, `amount`, `currency`
  (PHP | USD), `probability`, `expected_close_date`, owner_id, status
  (open | won | lost), `closed_at`, `lost_reason`.
- **activities** — type (call | meeting | note | task | email), subject, body,
  `due_at`, `completed_at`, `related_type`/`related_id`, owner_id.
- **tags** / **entity_tags** — many-to-many.
- **custom_fields** / **custom_field_values** — user-defined fields (EAV).
- **automation_rules** — JSONB trigger/conditions/actions; **automation_runs** logs.
- **jobs** — type, payload jsonb, run_at, status, attempts, last_error.
- **email_accounts** — OAuth tokens (encrypted), provider, sync cursor.
- **email_threads** / **email_messages** — linked to contacts/deals.
- **notifications**, **audit_log**, **outbox_events**, **report_snapshots**,
  **saved_reports**.

Indexes on `organization_id`, owner, status, `expected_close_date`, and email lookups.

## 5. Go API design

- Stack: `chi` router + `huma` (auto OpenAPI + typed handlers) + `pgx`/`sqlc` +
  `wneessen/go-mail` for SMTP.
- Auth middleware verifies the Supabase JWT (JWKS), injects user + role, enforces RBAC:
  reps see their own records, managers see all, admins manage settings.
- **Transactional outbox**: every domain write emits an `outbox_events` row in the same
  transaction; the cron tick dispatches automation and enqueues jobs exactly once.
- REST groups:
  `/auth/me`, `/companies`, `/contacts`, `/deals`, `/pipelines`, `/activities`,
  `/tags`, `/custom-fields`, `/automations`, `/reports`, `/forecast`, `/emails`,
  `/integrations`, `/users`, `/audit`.
- Internal endpoints (Vault-secret header):
  `/internal/cron/tick` drains due jobs, sends reminders, runs automation actions,
  refreshes snapshots.
- Notifications via SSE with polling fallback.

## 6. Workflow automation + email reminders

- Rule shape (JSON): `{ trigger, conditions, actions }`.
  - Triggers: record created/updated, field changed, stage changed, deal won/lost,
    scheduled, task due, inbound email (Phase 4).
  - Conditions: field comparators with AND/OR groups.
  - Actions: send email (template + merge fields), create task/activity, update record,
    assign owner, wait/delay, webhook.
- Execution: outbox -> rule matcher -> `jobs` row (`run_at` for delays) -> run log.
- Idempotency key per `(rule, record, event)` to prevent duplicate sends and loops.
- Templates stored in the DB with `{{contact.first_name}}`-style merge fields,
  preview + test send from the UI.

## 7. Reporting and sales forecasting

- Dashboards: pipeline by stage, win/loss rate, activity volume, rep leaderboard,
  revenue trend.
- Forecast: `amount × stage probability` plus historical stage conversion;
  month/quarter toggle; commit vs best-case vs pipeline.
- **Currency: totals are kept strictly separate.** PHP and USD are reported as their
  own totals; there is no conversion and no combined figure.
- Nightly pg_cron job writes `report_snapshots` so trends/history survive deal edits.
- Go aggregates via parameterized SQL / materialized views; frontend charts with
  Recharts or Tremor; CSV export.

## 8. Frontend design

- Next.js App Router; shadcn/ui + Tailwind; TanStack Query for server state and RSC for
  initial loads.
- Tables: TanStack Table. Forms: react-hook-form + zod. Kanban: dnd-kit.
  Charts: Recharts/Tremor.
- Screens: login, auth callback, dashboard, contacts, companies, deals pipeline,
  activities/tasks, reports, automations builder, settings (users/roles, custom fields,
  email accounts, templates, currencies).
- Typed API client generated from Go's OpenAPI (`openapi-typescript`) so contracts stay
  in sync.

## 9. Auth and email verification

- **Google OAuth** configured in Supabase Auth (Google Cloud OAuth client). Google
  users are already verified by Google.
- Email/password signups: "Confirm email" enabled; Supabase sends the link and flips
  `email_confirmed_at` automatically when clicked. Next.js `/auth/callback` handles the
  redirect.
- Supabase Auth custom SMTP = **Gmail** (`smtp.gmail.com:587`, App Password) so
  confirmation email is reliable. App mail (reminders/automation) is sent by Go through
  the same Gmail account using `wneessen/go-mail`.
- Configure redirect URLs for `localhost:3000`, the Cloudflare Tunnel dev URL, and the
  Vercel domain.
- Gmail "From" must match the authenticated account/alias to avoid spoofing rejection.
  Cloudflare Tunnel exposes local Go for OAuth callbacks during development.

## 10. Email integration (Phase 4, highest risk)

- Gmail API read-sync; Microsoft Graph optionally later. OAuth refresh tokens encrypted
  with AES-GCM (key in env).
- Match messages to contacts by email address; attach to timelines; manual link/unlink.
- Polling first, push (Gmail watch / Graph subscriptions) later.
- Flagged last because OAuth review, token refresh, and provider quirks add risk.

## 11. Security

- JWKS JWT verification, short-lived tokens, HTTPS only, strict CORS to the Vercel
  domain.
- Rate limiting, huma schema validation, parameterized queries only.
- Encrypted OAuth tokens; secrets in Render/Vercel env and Supabase Vault;
  least-privilege DB role.
- Audit log for auth and record changes; Gmail App Password stored only server-side.

## 12. Deployment and DevOps

- **Vercel:** `apps/web` (preview per PR, production on main).
- **Render:** single Docker web service (`cmd/api`) on the free plan.
- **Supabase:** managed Postgres/Auth/Storage; migrations applied by CI
  (`golang-migrate`).
- **pg_cron:** schedule `/internal/cron/tick` every 1–5 minutes and a nightly snapshot
  job; secret kept in Supabase Vault.
- **Docker:** multi-stage Go build to distroless; `docker-compose.yml` for local
  Postgres (and optional MailHog).
- **CI (GitHub Actions):** lint, Go tests, web typecheck/build, Docker build,
  migrate + deploy gates.
- **Observability:** structured Go logs, `/healthz` and `/readyz`, Render metrics.

## 13. Phased delivery

- **Phase 0 — Setup (2–3 days):** install Go + Docker; create Supabase/Vercel/Render
  projects; Google OAuth + Gmail SMTP + redirect URLs; pg_cron/pg_net; login to
  `/auth/me` working end-to-end.
- **Phase 1 — Core CRM (1.5–2 weeks):** companies, contacts, activities/tasks, deals
  Kanban, roles/permissions, custom fields, dual-currency amounts.
- **Phase 2 — Reminders + automation (1–1.5 weeks):** outbox, jobs table, cron tick,
  email templates, rule engine + builder UI.
- **Phase 3 — Reporting + forecasting (1 week):** dashboards, weighted forecast,
  separate PHP/USD totals, snapshots, CSV export.
- **Phase 4 — Email integration (2–3 weeks):** Gmail OAuth sync and linking.
- **Phase 5 — Hardening (3–5 days):** audit log, rate limits, loading/empty/error
  states, docs.

## 14. Prerequisites

- Install **Go 1.25+**, **Docker Desktop**, and the **Supabase CLI**
  (Node 24 and Git are already present).
- Accounts: Supabase, Vercel, Render, Google Cloud (OAuth client), Gmail with 2FA and an
  App Password.

## 15. Risks and mitigations

- **Cold starts / cron lag** -> cron wakes the service; idempotent jobs; acceptable
  prototype latency.
- **Supabase idle pause** -> resume manually; documented.
- **Gmail limits/flags** -> low volume only; move to Resend with a verified domain later.
- **Automation loops** -> run cap + idempotency keys.
- **Forecast accuracy** -> snapshots + editable probabilities.
- **Dual currency confusion** -> always show the record's currency; totals never mixed.

# Phase 0 Setup Checklist

Get the frontline running: Supabase (DB + Auth), Google login, Gmail SMTP,
migrations, pg_cron jobs, Render (Go API), Vercel (web).

## 1. Prerequisites

- Install Go 1.25+, Docker Desktop, and the Supabase CLI.
- Node 24 and Git are already installed.
- Accounts: Supabase, Vercel, Render, Google Cloud, a Gmail account with 2FA.

## 2. Supabase project

1. Create a project at supabase.com (free plan).
2. Note the Project URL, anon key, and the database connection string.
3. Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example`
   to `apps/web/.env.local`, then fill in the values.

## 3. Database migration

Run `apps/api/migrations/0001_init.sql` in the Supabase SQL editor, or with the
CLI:

```bash
supabase db push
```

It creates `org_settings`, `users`, `jobs`, `outbox_events`, enables RLS, and
adds an `auth.users` trigger that mirrors new users into `public.users`.

## 4. Google OAuth

1. Google Cloud Console -> create a project.
2. APIs & Services -> OAuth consent screen: External, Testing, add your email
   as a test user.
3. Credentials -> Create OAuth client ID -> Web application.
4. Authorized JavaScript origins:
   - `http://localhost:3000`
   - `https://YOUR-APP.vercel.app`
5. Authorized redirect URI (this is Supabase, not your app):
   - `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
6. Supabase -> Authentication -> Providers -> Google: enable, paste Client ID
   and Client Secret.

## 5. Email (Gmail SMTP)

1. Enable 2-Step Verification on the Gmail account.
2. Create an App Password (Google Account -> Security -> App passwords).
3. Supabase -> Authentication -> Providers -> Email: enable "Confirm email".
4. Supabase -> Authentication -> SMTP Settings: use custom SMTP:
   - Host: `smtp.gmail.com`
   - Port: `587`
   - Username: full Gmail address
   - Password: the App Password
   - Sender email: the same Gmail address
5. Put the same Gmail credentials in `apps/api/.env` (`SMTP_USER`, `SMTP_PASS`,
   `SMTP_FROM`) so Go can send reminders and automation mail.

## 6. Auth URL configuration

Supabase -> Authentication -> URL Configuration:

- Site URL: `https://YOUR-APP.vercel.app`
- Redirect URLs:
  - `http://localhost:3000/auth/callback`
  - `https://YOUR-APP.vercel.app/auth/callback`
  - `https://YOUR-TUNNEL.trycloudflare.com/auth/callback` (dev tunnel)

Email confirmation and Google OAuth both land on `/auth/callback`, which
exchanges the code for a session automatically.

## 7. pg_cron scheduler

1. Enable the `pg_cron` and `pg_net` extensions in the Supabase dashboard
   (Database -> Extensions).
2. Deploy the API first so you have its public URL.
3. Edit `supabase/cron.sql`:
   - Replace `https://YOUR-API.onrender.com` with the Render URL.
   - Replace `change-me` with a long random secret.
4. Run it in the SQL editor. It stores the URL and secret in Supabase Vault and
   schedules:
   - `crm_tick` every minute -> `/internal/cron/tick` (job drainer, reminders).
   - `crm_snapshot` daily at 02:00 UTC -> `/internal/cron/snapshot`.
5. Set the same secret as `CRON_SECRET` in the Render environment.

## 8. Deploy the Go API on Render

1. New -> Web Service -> connect the repo.
2. Root directory: `apps/api`. Environment: Docker.
3. Plan: Free. Health check path: `/healthz`.
4. Environment variables from `apps/api/.env` (`DATABASE_URL`, `SUPABASE_URL`,
   `SUPABASE_JWT_SECRET` or `SUPABASE_JWKS_URL`, `CRON_SECRET`,
   `ALLOWED_ORIGIN`, SMTP vars).
5. For `DATABASE_URL` use the Supabase pooler connection string.

## 9. Deploy the web app on Vercel

1. Import the repo. Root directory: `apps/web`. Framework: Next.js.
2. Environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL` = the Render URL

## 10. Local development

```bash
docker compose up -d
cd apps/api
go mod tidy
go run ./cmd/api
```

```bash
cd apps/web
npm install
npm run dev
```

## 11. Email integration (Gmail / Outlook sync)

Read-only mailbox sync is optional. Values are stored in `apps/api/.env`.

1. Generate a token encryption key (32 bytes, base64):
   ```bash
   openssl rand -base64 32
   ```
   Set it as `EMAIL_TOKEN_KEY` (used for AES-256-GCM at rest and OAuth state signing).
2. Google: create an OAuth 2.0 Client (Web) in Google Cloud. Add authorized
   redirect URI `https://YOUR-API/integrations/email/gmail/callback`, enable the
   Gmail API, and set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
3. Microsoft (optional): register an app in Entra ID with delegated
   `Mail.Read`, `User.Read`, `offline_access`. Add redirect URI
   `https://YOUR-API/integrations/email/microsoft/callback` and set
   `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT`.
4. Set `PUBLIC_API_URL` (API base, must match the redirect URI host) and
   `FRONTEND_URL` (where users return after OAuth).
5. Apply migration `0004_email_sync.sql`.
6. Connect a mailbox from **Integrations** in the app. The cron tick also syncs
   connected accounts; use **Sync now** for an immediate pull.

## 12. Verify

- `/` loads and links to login.
- Google login returns to `/dashboard` with your email.
- Email/password signup sends a confirmation mail; the link verifies the user.
- Dashboard -> "Verify API token" returns your user JSON from the Go API.
- In the Supabase SQL editor: `select * from cron.job;` shows both jobs active.

## Free-tier notes

- Render sleeps after 15 minutes idle; the first request takes about a minute
  and pg_cron wakes it on the next tick.
- Supabase pauses a free project after 7 days of inactivity; resume it manually.
- Gmail SMTP handles low volume only; move to Resend with a verified domain
  before real production traffic.

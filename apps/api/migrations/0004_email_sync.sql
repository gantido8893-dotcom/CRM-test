create table if not exists public.email_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  provider text not null check (provider in ('gmail', 'microsoft')),
  email text not null,
  display_name text,
  access_token_enc text,
  refresh_token_enc text not null,
  token_expires_at timestamptz,
  scope text,
  sync_cursor jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'error', 'disconnected')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider, email)
);
create index if not exists email_accounts_org_idx
  on public.email_accounts (organization_id, status);

create table if not exists public.email_threads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  account_id uuid not null references public.email_accounts(id) on delete cascade,
  provider_thread_id text not null,
  subject text,
  snippet text,
  latest_message_at timestamptz,
  message_count int not null default 0,
  contact_id uuid references public.contacts(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  linked_manually boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, provider_thread_id)
);
create index if not exists email_threads_org_idx
  on public.email_threads (organization_id, latest_message_at desc);
create index if not exists email_threads_contact_idx
  on public.email_threads (organization_id, contact_id);

create table if not exists public.email_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  account_id uuid not null references public.email_accounts(id) on delete cascade,
  thread_id uuid not null references public.email_threads(id) on delete cascade,
  provider_message_id text not null,
  direction text not null default 'inbound' check (direction in ('inbound', 'outbound')),
  from_email text,
  from_name text,
  to_emails jsonb not null default '[]'::jsonb,
  cc_emails jsonb not null default '[]'::jsonb,
  subject text,
  snippet text,
  body_text text,
  body_html text,
  sent_at timestamptz,
  contact_id uuid references public.contacts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (account_id, provider_message_id)
);
create index if not exists email_messages_thread_idx
  on public.email_messages (thread_id, sent_at);
create index if not exists email_messages_org_idx
  on public.email_messages (organization_id, sent_at desc);

do $$
declare
  t text;
begin
  foreach t in array array['email_accounts', 'email_threads']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

alter table public.email_accounts enable row level security;
alter table public.email_threads enable row level security;
alter table public.email_messages enable row level security;

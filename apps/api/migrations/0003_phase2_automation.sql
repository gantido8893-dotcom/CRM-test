create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  name text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists email_templates_org_idx on public.email_templates (organization_id, created_at desc);

create table if not exists public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  name text not null,
  enabled boolean not null default true,
  trigger_type text not null,
  trigger_config jsonb not null default '{}'::jsonb,
  conditions jsonb not null default '[]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists automation_rules_org_idx on public.automation_rules (organization_id, enabled, trigger_type);

create table if not exists public.automation_runs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  rule_id uuid references public.automation_rules(id) on delete set null,
  event_id bigint references public.outbox_events(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','running','done','failed','skipped')),
  idempotency_key text,
  input jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists automation_runs_idempotency_idx on public.automation_runs (idempotency_key) where idempotency_key is not null;
create index if not exists automation_runs_org_idx on public.automation_runs (organization_id, created_at desc);

create table if not exists public.report_snapshots (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  snapshot_date date not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (organization_id, snapshot_date)
);

alter table public.jobs add column if not exists dedupe_key text;
create unique index if not exists jobs_dedupe_key_idx on public.jobs (dedupe_key) where dedupe_key is not null;

create or replace function public.emit_outbox()
returns trigger
language plpgsql
as $$
declare
  rec_id uuid;
  org_id uuid;
  payload jsonb;
begin
  if tg_op = 'DELETE' then
    rec_id := old.id;
    org_id := old.organization_id;
    payload := to_jsonb(old);
  else
    rec_id := new.id;
    org_id := new.organization_id;
    payload := to_jsonb(new);
  end if;

  insert into public.outbox_events (event_type, record_type, record_id, payload)
  values (
    lower(tg_op) || '.' || tg_table_name,
    tg_table_name,
    rec_id,
    jsonb_build_object('op', lower(tg_op), 'record_type', tg_table_name, 'record_id', rec_id, 'organization_id', org_id, 'data', payload)
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['companies', 'contacts', 'deals', 'activities']
  loop
    execute format('drop trigger if exists emit_outbox on public.%I', t);
    execute format('create trigger emit_outbox after insert or update on public.%I for each row execute function public.emit_outbox()', t);
  end loop;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['email_templates', 'automation_rules', 'automation_runs']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

alter table public.email_templates enable row level security;
alter table public.automation_rules enable row level security;
alter table public.automation_runs enable row level security;
alter table public.report_snapshots enable row level security;

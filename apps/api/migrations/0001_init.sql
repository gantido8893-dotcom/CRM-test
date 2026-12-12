create extension if not exists pgcrypto;

create table if not exists public.org_settings (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Company',
  default_currency char(3) not null default 'PHP',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.users (
  id uuid primary key,
  email text,
  full_name text,
  role text not null default 'rep' check (role in ('admin', 'manager', 'rep')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id bigint generated always as identity primary key,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  run_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed')),
  attempts int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jobs_due_idx on public.jobs (status, run_at);

create table if not exists public.outbox_events (
  id bigint generated always as identity primary key,
  event_type text not null,
  record_type text not null,
  record_id uuid,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists outbox_unprocessed_idx
  on public.outbox_events (processed_at)
  where processed_at is null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name')
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.users.full_name, excluded.full_name),
        updated_at = now();
  return new;
end;
$$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'auth' and table_name = 'users'
  ) then
    execute 'drop trigger if exists on_auth_user_created on auth.users';
    execute 'create trigger on_auth_user_created
      after insert or update on auth.users
      for each row execute function public.handle_new_user()';
  end if;
end $$;

alter table public.org_settings enable row level security;
alter table public.users enable row level security;
alter table public.jobs enable row level security;
alter table public.outbox_events enable row level security;

insert into public.org_settings (name, default_currency)
select 'My Company', 'PHP'
where not exists (select 1 from public.org_settings);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  name text not null,
  domain text,
  industry text,
  size text,
  owner_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists companies_org_created_idx on public.companies (organization_id, created_at desc);
create index if not exists companies_org_name_idx on public.companies (organization_id, lower(name));

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  first_name text not null default '',
  last_name text not null default '',
  email text,
  phone text,
  title text,
  owner_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists contacts_org_created_idx on public.contacts (organization_id, created_at desc);
create index if not exists contacts_org_company_idx on public.contacts (organization_id, company_id);
create index if not exists contacts_org_email_idx on public.contacts (organization_id, lower(email));

create table if not exists public.pipelines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pipelines_org_idx on public.pipelines (organization_id);

create table if not exists public.stages (
  id uuid primary key default gen_random_uuid(),
  pipeline_id uuid not null references public.pipelines(id) on delete cascade,
  name text not null,
  position int not null default 0,
  probability int not null default 0 check (probability between 0 and 100)
);
create index if not exists stages_pipeline_idx on public.stages (pipeline_id, position);

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  pipeline_id uuid references public.pipelines(id) on delete set null,
  stage_id uuid references public.stages(id) on delete set null,
  name text not null,
  amount numeric(14, 2) not null default 0,
  currency char(3) not null default 'PHP' check (currency in ('PHP', 'USD')),
  probability int not null default 0 check (probability between 0 and 100),
  expected_close_date date,
  owner_id uuid references public.users(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'won', 'lost')),
  closed_at timestamptz,
  lost_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deals_org_created_idx on public.deals (organization_id, created_at desc);
create index if not exists deals_org_stage_idx on public.deals (organization_id, stage_id);
create index if not exists deals_org_status_idx on public.deals (organization_id, status);
create index if not exists deals_org_close_date_idx on public.deals (organization_id, expected_close_date);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  type text not null check (type in ('call', 'meeting', 'note', 'task', 'email')),
  subject text not null,
  body text,
  due_at timestamptz,
  completed_at timestamptz,
  related_type text,
  related_id uuid,
  owner_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists activities_org_due_idx on public.activities (organization_id, due_at);
create index if not exists activities_org_related_idx on public.activities (organization_id, related_type, related_id);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.org_settings(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists tags_org_name_idx on public.tags (organization_id, lower(name));

create table if not exists public.entity_tags (
  tag_id uuid not null references public.tags(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  primary key (tag_id, entity_type, entity_id)
);
create index if not exists entity_tags_entity_idx on public.entity_tags (entity_type, entity_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['companies', 'contacts', 'pipelines', 'deals', 'activities']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

do $$
declare
  pid uuid;
begin
  if not exists (select 1 from public.pipelines) then
    insert into public.pipelines (organization_id, name, is_default)
    select id, 'Sales Pipeline', true from public.org_settings order by created_at limit 1
    returning id into pid;

    insert into public.stages (pipeline_id, name, position, probability) values
      (pid, 'Qualification', 1, 10),
      (pid, 'Needs Analysis', 2, 25),
      (pid, 'Proposal', 3, 50),
      (pid, 'Negotiation', 4, 75),
      (pid, 'Closed Won', 5, 100),
      (pid, 'Closed Lost', 6, 0);
  end if;
end $$;

alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.pipelines enable row level security;
alter table public.stages enable row level security;
alter table public.deals enable row level security;
alter table public.activities enable row level security;
alter table public.tags enable row level security;
alter table public.entity_tags enable row level security;

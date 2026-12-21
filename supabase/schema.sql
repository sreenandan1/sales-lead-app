-- Run this whole file in Supabase Dashboard > SQL Editor
create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  username text not null unique,
  password_hash text not null,
  role text not null default 'salesman' check (role in ('salesman','admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  salesman_id uuid not null references users(id) on delete cascade,
  company_name text not null default '',
  customer_name text not null,
  designation text not null default '',
  phone text not null,
  email_or_company text not null default '',
  address text not null,
  requirement text not null,
  remarks text not null default '',
  scheduled_at timestamptz not null,
  status text not null default 'created'
    check (status in ('created','visited','contacted','interested','not_interested','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists lead_status_history (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  old_status text,
  new_status text not null,
  note text not null default '',
  next_followup_at timestamptz,
  changed_by uuid references users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists idx_leads_salesman_sched on leads(salesman_id, scheduled_at);
create index if not exists idx_leads_status on leads(status);
create index if not exists idx_history_lead on lead_status_history(lead_id, changed_at desc);
create index if not exists idx_history_changed_at on lead_status_history(changed_at desc);

-- Security: only the backend (service_role key) can touch data. Browser/anon access is blocked.
alter table users enable row level security;
alter table leads enable row level security;
alter table lead_status_history enable row level security;

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

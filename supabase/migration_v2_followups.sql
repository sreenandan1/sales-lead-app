-- Run this migration in Supabase Dashboard > SQL Editor for an existing database
alter table leads add column if not exists company_name text not null default '';
alter table leads add column if not exists designation text not null default '';

-- Backfill company_name from legacy email_or_company where empty
update leads
set company_name = email_or_company
where coalesce(trim(company_name), '') = '' and coalesce(trim(email_or_company), '') <> '';

-- Allow email_or_company to be empty/defaulted going forward
alter table leads alter column email_or_company set default '';

-- Update status check constraint to support Visited & Closed
alter table leads drop constraint if exists leads_status_check;
alter table leads add constraint leads_status_check
  check (status in ('created','visited','contacted','interested','not_interested','closed'));

-- Track next scheduled follow-up timestamp on each follow-up/status history item
alter table lead_status_history add column if not exists next_followup_at timestamptz;

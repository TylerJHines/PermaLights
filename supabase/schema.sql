-- ============================================================
--  PermaLights DM — database setup
--  Paste this whole file into Supabase → SQL Editor → Run.
--  Safe to run more than once.
-- ============================================================

create extension if not exists pgcrypto;

create table if not exists quotes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- secret code in the customer's link (so nobody can guess other quotes)
  token text unique not null default encode(gen_random_bytes(18), 'hex'),

  -- What the customer typed
  name text not null,
  email text not null,
  phone text not null,
  contact_pref text not null default 'email' check (contact_pref in ('email', 'text')),
  sms_consent boolean not null default false,
  street text not null,
  city text,
  state text,
  zip text,
  message text,

  -- Verified address (Google Maps)
  full_address text,
  county text,
  lat double precision,
  lng double precision,

  -- Workflow status:
  -- new → estimated → quote_sent → accepted / declined
  -- needs_review (AI failed) · revised_sent · paid · ordered · completed · denied
  status text not null default 'new',

  -- AI estimate
  footprint_perimeter_ft numeric,
  ai_linear_feet numeric,
  ai_confidence text,
  ai_notes text,
  ai_details jsonb,
  ai_sources jsonb,
  ai_materials numeric,
  ai_labor numeric,
  ai_total numeric,
  estimated_at timestamptz,
  quote_sent_at timestamptz,

  -- Customer's answer
  customer_response text check (customer_response in ('accepted', 'declined')),
  customer_responded_at timestamptz,

  -- Your decision + verified numbers
  admin_decision text check (admin_decision in ('approved', 'denied')),
  admin_decided_at timestamptz,
  actual_linear_feet numeric,
  actual_materials numeric,
  actual_labor numeric,
  actual_total numeric,
  actual_sent_at timestamptz,
  followup_cleared_at timestamptz,
  supplier_order jsonb,
  internal_notes text,

  -- Payment
  stripe_session_id text,
  paid_at timestamptz,
  amount_paid numeric
);

create index if not exists quotes_created_at_idx on quotes (created_at);
create index if not exists quotes_status_idx on quotes (status);

create table if not exists quote_events (
  id bigint generated always as identity primary key,
  quote_id uuid not null references quotes (id) on delete cascade,
  created_at timestamptz not null default now(),
  type text not null,
  message text
);

create index if not exists quote_events_quote_idx on quote_events (quote_id, created_at);

-- Lock the tables: only the server (service_role key) can read/write.
alter table quotes enable row level security;
alter table quote_events enable row level security;

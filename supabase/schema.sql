-- PulihKedai schema. Run once in the Supabase SQL editor.
-- Server-only access via service role key (bypasses RLS). No public policies.

create table if not exists reports (
  id text primary key,
  channel text not null,
  chat_id text,
  lang text not null default 'ms',
  status text not null default 'draft',
  profile jsonb not null default '{}'::jsonb,
  description text not null default '',
  transcript text,
  summary text,
  water_level_cm int,
  analyzer text,
  items jsonb not null default '[]'::jsonb,
  aid jsonb not null default '[]'::jsonb,
  flags jsonb not null default '[]'::jsonb,
  consent_at timestamptz,
  registered_at timestamptz,
  notarization jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reports_status_idx on reports(status);

create table if not exists evidence (
  id text primary key,
  report_id text not null references reports(id) on delete cascade,
  kind text not null,
  storage_path text not null,
  sha256 text not null,
  size_kb int,
  mime text,
  captured_at timestamptz,        -- photo EXIF / video container capture time
  gps_lat double precision,       -- photo EXIF GPS / video container location
  gps_lng double precision,
  capture_source text,            -- exif | site (bot: shared location) | camera (web: Take photo now)
  received_at timestamptz not null default now(),
  frame_index int,
  parent_id text
);
-- for projects created before capture GPS was added
alter table evidence add column if not exists gps_lat double precision;
alter table evidence add column if not exists gps_lng double precision;
alter table evidence add column if not exists capture_source text;
create index if not exists evidence_sha_idx on evidence(sha256);
create index if not exists evidence_report_idx on evidence(report_id);
-- one "Frame N" per report: makes concurrent uploads safe (media.ts retries on conflict)
create unique index if not exists evidence_frame_uidx on evidence(report_id, frame_index) where kind = 'frame';

create table if not exists sessions (
  channel text not null,
  chat_id text not null,
  state text not null,
  report_id text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (channel, chat_id)
);

alter table reports  enable row level security;
alter table evidence enable row level security;
alter table sessions enable row level security;

-- New Supabase projects do not auto-grant API roles on new tables. Grant the server-side
-- service role only. anon/authenticated get NOTHING: the browser never talks to Supabase directly.
grant usage on schema public to service_role;
grant select, insert, update, delete on table reports, evidence, sessions to service_role;
revoke all on table reports, evidence, sessions from anon, authenticated;

-- Storage: create a PRIVATE bucket "evidence" (Dashboard -> Storage), file size limit 25 MB.
-- Or run:
insert into storage.buckets (id, name, public, file_size_limit)
values ('evidence', 'evidence', false, 26214400)
on conflict (id) do nothing;

-- Daily app-open time, one row per device per day (daily total = sum of that day's rows)
create table if not exists public.app_usage (
  id text primary key,
  date text not null,
  device_id text,
  active_seconds integer not null default 0,
  open_count integer not null default 0,
  first_open_at timestamptz,
  last_active_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists app_usage_date_idx on public.app_usage (date);

-- Study timer sessions: link each session to a subject (paper) and chapter, with exact seconds and local day
alter table public.focus_sessions
  add column if not exists date text,
  add column if not exists started_at timestamptz,
  add column if not exists duration_sec integer,
  add column if not exists paper_id text,
  add column if not exists chapter_id text;
create index if not exists focus_sessions_date_idx on public.focus_sessions (date);
create index if not exists focus_sessions_paper_idx on public.focus_sessions (paper_id);
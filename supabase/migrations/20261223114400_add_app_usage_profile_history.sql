alter table public.app_usage
  add column if not exists profile_id text;

create index if not exists app_usage_profile_date_idx
  on public.app_usage (profile_id, date desc);
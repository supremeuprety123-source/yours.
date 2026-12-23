-- Older app builds may write focus rows without a purpose. Keep those rows unclassified
-- rather than assuming they are study time (older Pomodoro builds also saved break cycles).
alter table public.focus_sessions
  alter column activity_type drop default,
  alter column activity_type drop not null;
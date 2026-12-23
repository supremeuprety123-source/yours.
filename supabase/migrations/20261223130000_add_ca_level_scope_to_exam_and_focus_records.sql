-- Keep CA Foundation, Intermediate and Final exam records separately scoped.
-- Nullable for legacy records; the app treats untagged legacy exam/mock rows as Foundation.
alter table public.exams add column if not exists level text;
alter table public.mock_scores add column if not exists level text;
alter table public.focus_sessions add column if not exists level text;

create index if not exists exams_level_date_idx on public.exams (level, date);
create index if not exists mock_scores_level_date_idx on public.mock_scores (level, date);
create index if not exists focus_sessions_level_completed_at_idx on public.focus_sessions (level, completed_at);

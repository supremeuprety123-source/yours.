create table if not exists public.practice_attempts (
  id text primary key,
  user_id text not null,
  mode text not null check (mode in ('quick','topic','chapter','mock')),
  level text not null check (level in ('Foundation','Intermediate','Final')),
  paper_id text null,
  chapter_id text null,
  question_count integer not null default 0,
  answers jsonb not null default '[]'::jsonb,
  score integer not null default 0,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  skipped_count integer not null default 0,
  duration_seconds integer not null default 0,
  started_at timestamptz not null,
  submitted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists practice_attempts_user_started_idx
  on public.practice_attempts (user_id, started_at desc);

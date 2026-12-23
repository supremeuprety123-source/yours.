alter table public.focus_sessions
  add column if not exists activity_type text not null default 'study';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'focus_sessions_activity_type_check'
      and conrelid = 'public.focus_sessions'::regclass
  ) then
    alter table public.focus_sessions
      add constraint focus_sessions_activity_type_check
      check (activity_type in ('study', 'revision', 'practice'));
  end if;
end
$$;

create index if not exists focus_sessions_date_chapter_idx
  on public.focus_sessions (date, chapter_id);
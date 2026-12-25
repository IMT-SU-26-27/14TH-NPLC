-- When a phone comes back online, its Rally leaderboard is read again. A score that arrives through Realtime during that
-- read is newer than the one in the list; updated_at tells them apart, as cp_scores already does.
alter table public.rally_scores add column updated_at timestamptz not null default now();

-- The real time, not now(): two saves for one team wait for each other, and now() is when each of them started, so the
-- newer score could get the older time.
create function private.set_updated_at_clock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger rally_scores_set_updated_at before update on public.rally_scores
  for each row execute function private.set_updated_at_clock();
create trigger cp_scores_set_updated_at before update on public.cp_scores
  for each row execute function private.set_updated_at_clock();

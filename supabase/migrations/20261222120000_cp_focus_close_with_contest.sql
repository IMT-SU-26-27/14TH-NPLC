-- A stretch away from the contest page now ends with the contest (22 Dec 2026).
-- It used to stay open until the participant opened the next live contest page. Someone out of fullscreen for 3 s when
-- the admin paused came back to a stretch as long as the pause, and a warning. One left open at the end of the
-- preliminary would have become a warning on the first page of the final, and after 25 days closing it failed because
-- duration_ms no longer fitted its integer.

create or replace function private.cp_sessions_close_focus_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cp_focus_events e
  -- The end time, when nobody opened a page to end the contest right then.
  set returned_at = greatest(e.left_at, least(now(), new.scheduled_end_at))
  where e.id in (
    -- Rows of a participant coming back at this moment are skipped, they close them themselves. Waiting for the row or
    -- for the per-team lock of cp_focus_events_mark_warning could deadlock with them, and the pause would fail.
    select f.id from public.cp_focus_events f
    where f.competition_id = new.competition_id and f.returned_at is null
      and pg_try_advisory_xact_lock(hashtextextended(f.registration_id::text, 0))
    for update skip locked
  );
  return null;
end;
$$;

revoke all on function private.cp_sessions_close_focus_events() from public, anon, authenticated;

create trigger cp_sessions_close_focus_events
  after update of status on public.cp_sessions
  for each row
  when (old.status = 'live' and new.status <> 'live')
  execute function private.cp_sessions_close_focus_events();

-- Rows left open by a run that is over. How long they really lasted is not known, so they count as 0.
update public.cp_focus_events e
set returned_at = e.left_at
where e.returned_at is null
  and not exists (
    select 1 from public.cp_sessions s
    where s.competition_id = e.competition_id and s.status = 'live' and e.left_at >= s.started_at
  );

-- Leaving through a link of the site is only reported on the next contest page, as a row opened there and dated back.
-- Dated back over a pause it would count the pause, so it starts at the last change of the session at the earliest, and
-- it counts as 0 when it began before this run of the contest. Unchanged otherwise.
-- shortcut: a freeze or a settings change moves that start too, so someone back within 5 s of it gets no warning. If that
-- matters, keep the time of the last resume in cp_sessions.
create or replace function private.cp_focus_events_mark_warning()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.returned_at is null or old.returned_at is not null then
    return new;
  end if;
  new.left_at := least(new.returned_at, greatest(new.left_at, (
    select case when new.left_at < s.started_at then new.returned_at else s.updated_at end from public.cp_sessions s
    where s.competition_id = new.competition_id and s.updated_at <= old.left_at
  )));
  -- One team's returns are judged one at a time, so two overlapping events cannot both become a warning.
  perform pg_advisory_xact_lock(hashtextextended(new.registration_id::text, 0));
  new.is_warning :=
    extract(epoch from (new.returned_at - new.left_at)) * 1000
      >= case when new.kind = 'fullscreen_exit' then 30000 else 5000 end
    and not exists (
      select 1 from public.cp_focus_events e
      where e.registration_id = new.registration_id
        and e.id <> new.id
        and e.is_warning
        and e.left_at < new.returned_at
        and e.returned_at > new.left_at
    );
  return new;
end;
$$;

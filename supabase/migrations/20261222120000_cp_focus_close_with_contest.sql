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
    -- skip locked: a participant coming back at this moment closes that row themselves. Waiting for it could deadlock
    -- with the per-team lock in cp_focus_events_mark_warning, and the pause would fail.
    select f.id from public.cp_focus_events f
    where f.competition_id = new.competition_id and f.returned_at is null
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

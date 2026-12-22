-- Checks that a stretch away from the contest page ends with the contest, and which ones become a warning. It creates
-- its own competition and team and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-focus-close.sql
-- It returns "cp-focus-close: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-focus-test@example.invalid', 'authenticated', 'authenticated');
  insert into public.competitions (slug, name, type)
  values ('zz-focus-test', 'Focus test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name) values (c, u, 'Focus test') returning id into r;
  insert into public.cp_sessions (competition_id, duration_seconds) values (c, 7200)
  on conflict (competition_id) do update set duration_seconds = 7200;
  update public.cp_sessions set status = 'live' where competition_id = c;

  -- pg_temp.away: a stretch still open that began this many seconds ago.
  create function pg_temp.away(p_competition uuid, p_registration uuid, p_seconds integer) returns uuid language sql as $f$
    insert into public.cp_focus_events (competition_id, registration_id, kind, left_at)
    values (p_competition, p_registration, 'tab_hidden', now() - make_interval(secs => p_seconds)) returning id;
  $f$;
  -- pg_temp.closed: the only stretch is closed with this length and warning; then it is removed.
  create function pg_temp.closed(p_registration uuid, p_ms integer, p_warning boolean, p_what text) returns void language plpgsql as $f$
  declare
    e record;
  begin
    delete from public.cp_focus_events where registration_id = p_registration returning * into strict e;
    if e.duration_ms is distinct from p_ms or e.is_warning <> p_warning then
      raise exception 'FAILED: % (got % ms, warning %)', p_what, e.duration_ms, e.is_warning;
    end if;
  end;
  $f$;

  perform pg_temp.away(c, r, 3);
  update public.cp_sessions set status = 'paused' where competition_id = c;
  perform pg_temp.closed(r, 3000, false, 'paused after 3 s away: no warning');

  update public.cp_sessions set status = 'live' where competition_id = c;
  perform pg_temp.away(c, r, 60);
  update public.cp_sessions set status = 'paused' where competition_id = c;
  perform pg_temp.closed(r, 60000, true, 'paused after 60 s away: warning');

  -- Nobody opened a page when the time ran out 30 days ago: the stretch lasts until the end time, not until now.
  update public.cp_sessions set status = 'live' where competition_id = c;
  update public.cp_sessions set started_at = now() - interval '30 days' - interval '2 hours', paused_seconds = 0 where competition_id = c;
  perform pg_temp.away(c, r, 30 * 86400 + 4);
  update public.cp_sessions set status = 'ended' where competition_id = c;
  perform pg_temp.closed(r, 4000, false, 'left 4 s before the end time: no warning');

  -- Left through a link 10 minutes ago, reported now, and the session changed (resumed) in between: only the time since.
  update public.cp_sessions set status = 'live' where competition_id = c;
  update public.cp_sessions set started_at = now() - interval '1 hour' where competition_id = c;
  perform pg_temp.away(c, r, 0);
  update public.cp_focus_events set left_at = now() - interval '10 minutes', returned_at = now() + interval '2 seconds' where registration_id = r;
  perform pg_temp.closed(r, 2000, false, 'away over a pause, 2 s after the resume: no warning');

  -- The same, but it began before the contest was started again.
  perform pg_temp.away(c, r, 0);
  update public.cp_focus_events set left_at = now() - interval '2 hours', returned_at = now() + interval '10 seconds' where registration_id = r;
  perform pg_temp.closed(r, 0, false, 'left during an earlier run: not counted');
end;
$$;

select 'cp-focus-close: all checks passed' as result;

rollback;

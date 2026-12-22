-- Checks when the CP leaderboard closes and opens again for participants. It creates its own competition and rolls
-- everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/leaderboard-freeze.sql
-- It returns "leaderboard-freeze: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
begin
  insert into public.competitions (slug, name, type)
  values ('zz-freeze-test', 'Freeze test', 'competitive_programming') returning id into c;
  insert into public.cp_sessions (competition_id, duration_seconds) values (c, 7200)
  on conflict (competition_id) do update set duration_seconds = 7200;

  -- pg_temp.state: opens the page (freeze check), then compares the freeze with what is expected.
  create function pg_temp.state(p_competition uuid, p_frozen boolean, p_what text) returns void language plpgsql as $f$
  begin
    perform public.cp_leaderboard_freeze_check(p_competition);
    if (select leaderboard_frozen_at is not null from public.cp_sessions where competition_id = p_competition) <> p_frozen then
      raise exception 'FAILED: %', p_what;
    end if;
  end;
  $f$;
  -- pg_temp.left: moves the clock so that this many minutes of the contest are left.
  create function pg_temp.left(p_competition uuid, p_minutes integer) returns void language sql as $f$
    update public.cp_sessions
    set started_at = now() + make_interval(mins => p_minutes) - make_interval(secs => duration_seconds + paused_seconds)
    where competition_id = p_competition;
  $f$;

  update public.cp_sessions set status = 'live' where competition_id = c;
  perform pg_temp.left(c, 16);
  perform pg_temp.state(c, false, '16 minutes left: still open');
  perform pg_temp.left(c, 14);
  perform pg_temp.state(c, true, '14 minutes left: closed');

  update public.cp_sessions set leaderboard_frozen_at = null where competition_id = c;
  perform pg_temp.state(c, false, 'opened by an admin after the cut-off: stays open');

  -- Same update as setContestStatus when an ended contest starts again.
  update public.cp_sessions set status = 'ended', leaderboard_frozen_at = now() where competition_id = c;
  update public.cp_sessions set status = 'live', leaderboard_frozen_at = null where competition_id = c;
  perform pg_temp.state(c, false, 'started again: open');
  perform pg_temp.left(c, 14);
  perform pg_temp.state(c, true, 'started again, 14 minutes left: closed');

  update public.cp_sessions set status = 'ended' where competition_id = c;
  update public.cp_sessions set status = 'live', leaderboard_frozen_at = null where competition_id = c;
  update public.cp_sessions set status = 'paused' where competition_id = c;
  perform pg_temp.left(c, 10);
  update public.cp_sessions set paused_at = now() - interval '50 minutes' where competition_id = c;
  perform pg_temp.state(c, false, 'paused with an hour left: open');
  update public.cp_sessions set status = 'live' where competition_id = c;
  perform pg_temp.state(c, false, 'resumed with an hour left: open');
  update public.cp_sessions set status = 'paused' where competition_id = c;
  perform pg_temp.left(c, 14);
  perform pg_temp.state(c, true, 'paused with 14 minutes left: closed');

  update public.cp_sessions set status = 'ended', duration_seconds = 600 where competition_id = c;
  update public.cp_sessions set status = 'live', leaderboard_frozen_at = null where competition_id = c;
  perform pg_temp.state(c, true, '10-minute contest started again: closed');
end;
$$;

select 'leaderboard-freeze: all checks passed' as result;

rollback;

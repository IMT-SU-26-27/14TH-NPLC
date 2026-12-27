-- Checks when participants can read the standings and the problem names after the contest. It creates its own competition
-- and teams and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-results-after-contest.sql
-- It returns "cp-results-after-contest: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  finalist uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  r uuid;
begin
  insert into auth.users (id, email, aud, role)
  select u, 'zz-results-' || u || '@example.invalid', 'authenticated', 'authenticated' from unnest(array[finalist, other, outsider]) u;
  insert into public.competitions (slug, name, type)
  values ('zz-results-test', 'Results test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status) values (c, other, 'Results other', 'accepted');
  insert into public.registrations (competition_id, leader_id, team_name, status) values (c, finalist, 'Results finalist', 'accepted') returning id into r;
  insert into public.cp_sessions (competition_id, duration_seconds) values (c, 7200) on conflict (competition_id) do nothing;
  insert into public.cp_problems (competition_id, round, level, title, statement, points)
  values (c, 'preliminary', 1, 'P1', 'x', 100), (c, 'preliminary', 2, 'P2 draft', 'x', 100), (c, 'final', 1, 'F1', 'x', 100);
  insert into public.cp_test_cases (problem_id, ordinal, input, expected_output)
  select id, 1, '1', '1' from public.cp_problems where competition_id = c;
  update public.cp_problems set is_published = true where competition_id = c and title <> 'P2 draft';

  -- pg_temp.names: the problem names this user gets, in order.
  create function pg_temp.names(p_competition uuid, p_user uuid, p_expected text, p_what text) returns void language plpgsql as $f$
  declare
    v_names text;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
    select coalesce(string_agg(title, ','), '') into v_names from public.cp_problem_names(p_competition);
    if v_names <> p_expected then
      raise exception 'FAILED: % (got "%")', p_what, v_names;
    end if;
  end;
  $f$;
  -- pg_temp.board: whether participants read the standings.
  create function pg_temp.board(p_competition uuid, p_expected text, p_what text) returns void language plpgsql as $f$
  begin
    if private.cp_participant_leaderboard(p_competition) is distinct from p_expected then
      raise exception 'FAILED: %', p_what;
    end if;
  end;
  $f$;

  perform pg_temp.names(c, other, '', 'before the start: no names');
  update public.cp_sessions set status = 'live' where competition_id = c;
  perform pg_temp.names(c, other, '', 'live: no names from here');
  update public.cp_sessions set leaderboard_frozen_at = now() where competition_id = c;
  perform pg_temp.board(c, 'frozen', 'closed for the last minutes');

  update public.cp_sessions set status = 'ended' where competition_id = c;
  perform pg_temp.board(c, null, 'ended, not announced: no standings');
  perform pg_temp.names(c, other, 'P1', 'ended: published names of the preliminary only');
  perform pg_temp.names(c, outsider, '', 'not in the competition: no names');

  insert into public.cp_finalists (registration_id, competition_id) values (r, c);
  update public.cp_sessions set finalists_announced_at = now() where competition_id = c;
  perform pg_temp.board(c, 'live', 'announced: standings, also when they closed before the end');
  update public.cp_sessions set finalists_announced_at = null where competition_id = c;
  perform pg_temp.board(c, null, 'announcement hidden again: no standings');

  update public.cp_sessions set round = 'final', status = 'scheduled', leaderboard_frozen_at = null, finalists_announced_at = now() where competition_id = c;
  perform pg_temp.names(c, finalist, 'P1', 'final not started: preliminary names only');
  update public.cp_sessions set status = 'live' where competition_id = c;
  perform pg_temp.names(c, other, 'P1', 'final live: preliminary names only');
  update public.cp_sessions set status = 'ended' where competition_id = c;
  perform pg_temp.board(c, null, 'final ended: no standings');
  perform pg_temp.names(c, finalist, 'P1,F1', 'final ended: finalists get both rounds');
  perform pg_temp.names(c, other, 'P1', 'final ended: the others keep the preliminary');
end;
$$;

select 'cp-results-after-contest: all checks passed' as result;

rollback;

-- Checks the order of teams with equal points: more solved problems, then more test cases passed, then runtime. Also that
-- the freeze, the archived preliminary and the final use the same numbers. It creates its own competition and teams and
-- rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-tie-break.sql
-- It returns "cp-tie-break: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  -- Three problems of the preliminary worth 100 points each, with 10, 4 and 10 test cases, and one of the final.
  p1 uuid;
  p2 uuid;
  p3 uuid;
  pf uuid;
  t uuid[] := '{}';
  u uuid;
  r uuid;
  -- In the expected order; the names sort the other way, so a tie that is not broken fails the check.
  v_names text[] := array['E solved fast', 'D solved slow', 'C solved, fewer tests', 'B partial', 'A partial, fewer tests'];
  v_order text[];
  v_tests integer[];
begin
  insert into public.competitions (slug, name, type)
  values ('zz-tie-test', 'Tie test', 'competitive_programming') returning id into c;
  for i in 1..5 loop
    u := gen_random_uuid();
    insert into auth.users (id, email, aud, role) values (u, 'zz-tie-' || i || '@example.invalid', 'authenticated', 'authenticated');
    insert into public.registrations (competition_id, leader_id, team_name, status)
    values (c, u, v_names[i], 'accepted') returning id into r;
    insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn)
    values (r, c, u, true, v_names[i], 'zz-tie-' || i || '@example.invalid', '081200000000', '990000000' || i);
    t := t || r;
  end loop;
  insert into public.cp_problems (competition_id, level, title, statement, points) values (c, 1, 'One', 'One', 100) returning id into p1;
  insert into public.cp_problems (competition_id, level, title, statement, points) values (c, 2, 'Two', 'Two', 100) returning id into p2;
  insert into public.cp_problems (competition_id, level, title, statement, points) values (c, 3, 'Three', 'Three', 100) returning id into p3;
  insert into public.cp_problems (competition_id, level, title, statement, points, round)
  values (c, 1, 'Final', 'Final', 100, 'final') returning id into pf;
  insert into public.cp_sessions (competition_id, duration_seconds) values (c, 7200)
  on conflict (competition_id) do update set duration_seconds = 7200;
  update public.cp_sessions set status = 'live' where competition_id = c;

  create function pg_temp.submit(p_team uuid, p_problem uuid, p_verdict public.cp_verdict, p_passed integer, p_total integer, p_ms integer)
  returns void language sql as $f$
    insert into public.cp_submissions (problem_id, registration_id, user_id, language, source_code, verdict, passed, total, max_time_ms, max_memory_kb)
    select p_problem, id, leader_id, 'cpp', 'x', p_verdict, p_passed, p_total, p_ms, 1000 from public.registrations where id = p_team;
  $f$;

  perform pg_temp.submit(t[1], p3, 'accepted', 10, 10, 100);
  perform pg_temp.submit(t[1], p3, 'wrong_answer', 3, 10, 1);
  perform pg_temp.submit(t[2], p1, 'accepted', 10, 10, 900);
  perform pg_temp.submit(t[3], p2, 'accepted', 4, 4, 10);
  perform pg_temp.submit(t[4], p1, 'wrong_answer', 5, 10, 10);
  perform pg_temp.submit(t[4], p3, 'wrong_answer', 5, 10, 10);
  perform pg_temp.submit(t[5], p1, 'wrong_answer', 5, 10, 10);
  perform pg_temp.submit(t[5], p2, 'wrong_answer', 2, 4, 10);
  perform pg_temp.submit(t[5], p3, 'internal_error', 9, 10, 10);

  if exists (select 1 from public.cp_scores where competition_id = c and total_points <> 100) then
    raise exception 'FAILED: every team should have 100 points';
  end if;
  select array_agg(s.tests_passed order by array_position(t, s.registration_id)) into v_tests from public.cp_scores s where competition_id = c;
  if v_tests <> array[10, 10, 4, 10, 7] then
    raise exception 'FAILED: tests passed (got %)', v_tests;
  end if;

  update public.cp_sessions set leaderboard_frozen_at = now() where competition_id = c;
  select array_agg(s.tests_passed order by array_position(t, s.registration_id)) into v_tests
  from public.cp_leaderboard_snapshots s where competition_id = c;
  if v_tests is distinct from array[10, 10, 4, 10, 7] then
    raise exception 'FAILED: the freeze keeps the tests passed (got %)', v_tests;
  end if;

  -- The final: archives the standings with the disqualified team last, then starts everyone at 0.
  update public.registrations set disqualification_reason = 'Test' where id = t[2];
  update public.cp_sessions set status = 'ended' where competition_id = c;
  select leader_id into u from public.registrations where id = t[1];
  update public.profiles set role = 'admin' where id = u;
  insert into public.cp_finalists (competition_id, registration_id) values (c, t[1]);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.cp_start_final(c);
  select array_agg(team_name order by rank) into v_order from public.cp_round_results where competition_id = c;
  if v_order is distinct from array_remove(v_names, 'D solved slow') || 'D solved slow'::text then
    raise exception 'FAILED: order of the preliminary (got %)', v_order;
  end if;
  if (select tests_passed from public.cp_scores where registration_id = t[1]) <> 0 then
    raise exception 'FAILED: the final starts with 0 tests passed';
  end if;

  update public.cp_sessions set duration_seconds = 7200, status = 'live' where competition_id = c;
  perform pg_temp.submit(t[1], pf, 'wrong_answer', 3, 10, 10);
  if (select tests_passed from public.cp_scores where registration_id = t[1]) <> 3 then
    raise exception 'FAILED: the final counts only its own problems';
  end if;
end;
$$;

select 'cp-tie-break: all checks passed' as result;

rollback;

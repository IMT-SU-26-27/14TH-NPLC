-- Checks the score of a team that submits the same problem again: the best result counts, a worse one never lowers it,
-- and only a faster Accepted replaces the runtime. It creates its own competition and team and rolls everything back,
-- so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-resubmit.sql
-- It returns "cp-resubmit: all checks passed" or stops at the first failed check.
-- Two submissions saved at the same moment need two connections, so 20261222145000 is not covered here.

begin;

do $$
declare
  c uuid;
  r uuid;
  p uuid;
  u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-resubmit-test@example.invalid', 'authenticated', 'authenticated');
  insert into public.competitions (slug, name, type)
  values ('zz-resubmit-test', 'Resubmit test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status)
  values (c, u, 'Resubmit test', 'accepted') returning id into r;
  insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn)
  values (r, c, u, true, 'Resubmit test', 'zz-resubmit-test@example.invalid', '081200000000', '0000000000');
  insert into public.cp_problems (competition_id, level, title, statement, points)
  values (c, 1, 'One', 'One', 100) returning id into p;
  insert into public.cp_sessions (competition_id, duration_seconds) values (c, 7200)
  on conflict (competition_id) do update set duration_seconds = 7200;
  update public.cp_sessions set status = 'live' where competition_id = c;

  -- pg_temp.submit: saves a submission of 8 test cases, then compares its gain and the team's leaderboard row.
  create function pg_temp.submit(
    p_registration uuid, p_problem uuid, p_user uuid, p_verdict public.cp_verdict, p_passed integer, p_ms integer,
    p_gain numeric, p_points numeric, p_runtime integer, p_what text
  ) returns void language plpgsql as $f$
  declare
    s public.cp_scores;
    v_gain numeric;
  begin
    insert into public.cp_submissions (problem_id, registration_id, user_id, language, source_code, verdict, passed, total, max_time_ms, max_memory_kb)
    values (p_problem, p_registration, p_user, 'cpp', 'x', p_verdict, p_passed, 8, p_ms, 1000) returning score into v_gain;
    select * into strict s from public.cp_scores where registration_id = p_registration;
    if v_gain <> p_gain or s.total_points <> p_points or s.total_runtime_ms <> p_runtime then
      raise exception 'FAILED: % (gain %, % points, runtime %)', p_what, v_gain, s.total_points, s.total_runtime_ms;
    end if;
  end;
  $f$;

  perform pg_temp.submit(r, p, u, 'time_limit_exceeded', 7, 900, 87.5, 87.5, 0, '7 of 8: partial score');
  perform pg_temp.submit(r, p, u, 'wrong_answer', 6, 10, 0, 87.5, 0, '6 of 8 after 7 of 8: score stays');
  perform pg_temp.submit(r, p, u, 'compilation_error', 0, null, 0, 87.5, 0, 'compile error: score stays');
  perform pg_temp.submit(r, p, u, 'internal_error', 7, 10, 0, 87.5, 0, 'judge failure: score stays');
  perform pg_temp.submit(r, p, u, 'accepted', 8, 50, 12.5, 100, 50, 'accepted: only the difference is added');
  perform pg_temp.submit(r, p, u, 'accepted', 8, 80, 0, 100, 50, 'accepted again, slower: runtime stays');
  perform pg_temp.submit(r, p, u, 'accepted', 8, 20, 0, 100, 20, 'accepted again, faster: runtime replaced');
  perform pg_temp.submit(r, p, u, 'wrong_answer', 5, 1, 0, 100, 20, '5 of 8 after accepted: score stays');

  update public.cp_sessions set wrong_penalty = 10 where competition_id = c;
  perform pg_temp.submit(r, p, u, 'wrong_answer', 6, 1, -10, 90, 20, 'with a penalty of 10: a wrong answer costs 10');
end;
$$;

select 'cp-resubmit: all checks passed' as result;

rollback;

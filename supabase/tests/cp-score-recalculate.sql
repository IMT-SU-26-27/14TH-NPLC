-- Checks that the leaderboard row follows the results per problem when a problem is deleted and when a team is
-- un-accepted and accepted again. It creates its own competition and team and rolls everything back, so it is safe on
-- DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-score-recalculate.sql
-- It returns "cp-score-recalculate: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  p1 uuid;
  p2 uuid;
  u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-score-test@example.invalid', 'authenticated', 'authenticated');
  insert into public.competitions (slug, name, type)
  values ('zz-score-test', 'Score test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status)
  values (c, u, 'Score test', 'accepted') returning id into r;
  insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn)
  values (r, c, u, true, 'Score test', 'zz-score-test@example.invalid', '081200000000', '9900000000');
  insert into public.cp_problems (competition_id, level, title, statement, points)
  values (c, 1, 'One', 'One', 100) returning id into p1;
  insert into public.cp_problems (competition_id, level, title, statement, points)
  values (c, 2, 'Two', 'Two', 200) returning id into p2;

  -- pg_temp.score: compares the team's leaderboard row with what is expected.
  create function pg_temp.score(p_registration uuid, p_points numeric, p_solved integer, p_what text) returns void language plpgsql as $f$
  declare
    s public.cp_scores;
  begin
    select * into strict s from public.cp_scores where registration_id = p_registration;
    if s.total_points <> p_points or s.solved <> p_solved
       or (select count(*) from jsonb_object_keys(s.problems)) <> p_solved then
      raise exception 'FAILED: % (got % points, % solved, %)', p_what, s.total_points, s.solved, s.problems;
    end if;
  end;
  $f$;

  perform pg_temp.score(r, 0, 0, 'accepted: 0 points');

  insert into public.cp_problem_scores (registration_id, problem_id, points, solved, solved_at, best_time_ms, best_memory_kb, achieved_at)
  values (r, p1, 100, true, now(), 10, 1000, now()), (r, p2, 200, true, now(), 20, 2000, now());
  update public.registrations set status = 'pending_payment' where id = r;
  if exists (select 1 from public.cp_scores where registration_id = r) then
    raise exception 'FAILED: a team that is not accepted is not on the leaderboard';
  end if;
  update public.registrations set status = 'accepted' where id = r;
  perform pg_temp.score(r, 300, 2, 'accepted again: keeps its points');

  delete from public.cp_problems where id = p1;
  perform pg_temp.score(r, 200, 1, 'problem deleted: its points are gone');

  update public.registrations set status = 'pending_payment' where id = r;
  delete from public.cp_problems where id = p2;
  if exists (select 1 from public.cp_scores where registration_id = r) then
    raise exception 'FAILED: deleting a problem must not add a team to the leaderboard';
  end if;

  -- What a submission saved while the team is being rejected does last (two connections, so not covered as such here).
  perform private.cp_refresh_score(r);
  if exists (select 1 from public.cp_scores where registration_id = r) then
    raise exception 'FAILED: scoring must not add a team that is not accepted to the leaderboard';
  end if;
end;
$$;

select 'cp-score-recalculate: all checks passed' as result;

rollback;

-- With equal points, the team with more solved problems ranks higher, then the team with more test cases passed, and only
-- then runtime and memory (Event CP, 25 Dec 2026). Runtime counts accepted runs only, so before this a team with partial
-- answers alone (runtime 0) ranked above a team that solved a problem with the same points.
-- The site sorts the same way in src/lib/data/cp.ts and src/hooks/use-leaderboard-realtime.ts. Run this migration before
-- deploying that code: it reads the new column.

alter table public.cp_scores add column tests_passed integer not null default 0;
alter table public.cp_leaderboard_snapshots add column tests_passed integer not null default 0;

-- The most tests a team passed in one submission, added up over the problems of the current round (cp_problem_scores is
-- emptied when the final starts).
create function private.cp_tests_passed(p_registration_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(best.passed), 0)::integer
  from (
    select max(sub.passed) as passed
    from public.cp_problem_scores ps
    join public.cp_submissions sub on sub.registration_id = ps.registration_id and sub.problem_id = ps.problem_id
    where ps.registration_id = p_registration_id and sub.verdict not in ('internal_error', 'exec_format_error')
    group by ps.problem_id
  ) best;
$$;

revoke all on function private.cp_tests_passed(uuid) from public, anon, authenticated;

-- Unchanged except for tests_passed.
CREATE OR REPLACE FUNCTION private.cp_refresh_score(p_registration_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- One at a time per team: a team edited while its submission is being scored would otherwise write the total from before
  -- that submission.
  perform 1 from public.registrations where id = p_registration_id for no key update;
  insert into public.cp_scores (registration_id, competition_id, team_name, total_points, solved, tests_passed, total_runtime_ms, total_memory_kb, problems)
  select
    r.id,
    r.competition_id,
    r.team_name,
    -- Never below 0 (Event CP, 18 Nov 2026), in case a penalty is set again.
    greatest(coalesce(sum(ps.points), 0), 0),
    count(ps.problem_id) filter (where ps.solved),
    private.cp_tests_passed(r.id),
    coalesce(sum(ps.best_time_ms) filter (where ps.solved), 0),
    coalesce(sum(ps.best_memory_kb) filter (where ps.solved), 0),
    private.cp_problem_status(r.id)
  from public.registrations r
  left join public.cp_problem_scores ps on ps.registration_id = r.id
  -- Read after the lock: a team rejected while its submission was being saved must not come back on the leaderboard.
  where r.id = p_registration_id and r.status = 'accepted'
  group by r.id, r.competition_id, r.team_name
  on conflict (registration_id) do update
    set total_points = excluded.total_points,
        solved = excluded.solved,
        tests_passed = excluded.tests_passed,
        total_runtime_ms = excluded.total_runtime_ms,
        total_memory_kb = excluded.total_memory_kb,
        problems = excluded.problems,
        team_name = excluded.team_name,
        updated_at = now();
end;
$function$;

-- Freezing copies the live scores; unfreezing drops the copy.
create or replace function private.cp_sessions_snapshot_leaderboard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.cp_leaderboard_snapshots where competition_id = new.competition_id;
  if new.leaderboard_frozen_at is not null then
    insert into public.cp_leaderboard_snapshots (
      registration_id, competition_id, team_name, total_points, solved, tests_passed, total_runtime_ms, total_memory_kb, problems
    )
    select registration_id, competition_id, team_name, total_points, solved, tests_passed, total_runtime_ms, total_memory_kb, problems
    from public.cp_scores
    where competition_id = new.competition_id;
  end if;
  return null;
end;
$$;

-- Unchanged except for the order of the archived standings and the reset of tests_passed.
create or replace function public.cp_start_final(p_competition_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.cp_sessions;
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can start the final' using errcode = '42501';
  end if;

  select * into v_session from public.cp_sessions where competition_id = p_competition_id for update;
  if not found or v_session.round <> 'preliminary' or v_session.status <> 'ended' then
    raise exception 'End the preliminary round before starting the final' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.cp_finalists where competition_id = p_competition_id) then
    raise exception 'Choose the finalists before starting the final' using errcode = 'P0001';
  end if;

  -- Keep the preliminary standings, in leaderboard order.
  insert into public.cp_round_results (
    competition_id, registration_id, round, rank, team_name, total_points, solved, total_runtime_ms, total_memory_kb
  )
  select
    competition_id, registration_id, 'preliminary',
    row_number() over (
      order by total_points desc, solved desc, tests_passed desc, total_runtime_ms, total_memory_kb, last_solved_at nulls last, team_name
    ),
    team_name, total_points, solved, total_runtime_ms, total_memory_kb
  from public.cp_scores
  where competition_id = p_competition_id
  on conflict (registration_id, round) do nothing;

  -- Every score starts again; submissions stay as the record of the preliminary.
  delete from public.cp_problem_scores ps
  using public.registrations r
  where r.id = ps.registration_id and r.competition_id = p_competition_id;
  delete from public.cp_scores s
  where s.competition_id = p_competition_id and not private.is_cp_finalist(s.registration_id);
  update public.cp_scores
  set total_points = 0, solved = 0, tests_passed = 0, total_runtime_ms = 0, total_memory_kb = 0, problems = '{}'::jsonb, updated_at = now()
  where competition_id = p_competition_id;

  -- Back to "scheduled" for the final; the admin sets its start and duration.
  update public.cp_sessions
  set round = 'final', status = 'scheduled', scheduled_start_at = null,
      leaderboard_frozen_at = null, leaderboard_frozen_auto = false
  where competition_id = p_competition_id;
end;
$$;

-- Fill in rows already recorded. A snapshot taken earlier gets the current number: the one at the freeze is not stored.
update public.cp_scores set tests_passed = private.cp_tests_passed(registration_id);
update public.cp_leaderboard_snapshots set tests_passed = private.cp_tests_passed(registration_id);

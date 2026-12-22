-- With equal points, the team with more solved problems ranks higher (22 Dec 2026). Runtime counts accepted runs only, so
-- without this a team with 100 points from partial answers alone (runtime 0) ranked above a team that solved a problem.
-- cp_start_final is unchanged except for the order of the archived standings; the site sorts the same way in
-- src/lib/data/cp.ts and src/hooks/use-leaderboard-realtime.ts.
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
      order by total_points desc, solved desc, total_runtime_ms, total_memory_kb, last_solved_at nulls last, team_name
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
  set total_points = 0, solved = 0, total_runtime_ms = 0, total_memory_kb = 0, problems = '{}'::jsonb, updated_at = now()
  where competition_id = p_competition_id;

  -- Back to "scheduled" for the final; the admin sets its start and duration.
  update public.cp_sessions
  set round = 'final', status = 'scheduled', scheduled_start_at = null,
      leaderboard_frozen_at = null, leaderboard_frozen_auto = false
  where competition_id = p_competition_id;
end;
$$;

-- A submission saved at the moment an admin rejected the team put the team back on the leaderboard: the rejection had
-- removed the row, then the score calculation inserted it again. Only the condition on the status is new.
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
  insert into public.cp_scores (registration_id, competition_id, team_name, total_points, solved, total_runtime_ms, total_memory_kb, problems)
  select
    r.id,
    r.competition_id,
    r.team_name,
    -- Never below 0 (Kenneth, 18 Nov 2026), in case a penalty is set again.
    greatest(coalesce(sum(ps.points), 0), 0),
    count(ps.problem_id) filter (where ps.solved),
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
        total_runtime_ms = excluded.total_runtime_ms,
        total_memory_kb = excluded.total_memory_kb,
        problems = excluded.problems,
        team_name = excluded.team_name,
        updated_at = now();
end;
$function$;

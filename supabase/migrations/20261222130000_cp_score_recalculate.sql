-- cp_scores (the leaderboard row) is now always added up from cp_problem_scores (22 Dec 2026).
-- Before, only a new submission did that, so deleting a problem left its points in every team's total until that team's
-- next submission, and a team that was un-accepted and accepted again came back with 0 points.

-- Writes a team's leaderboard row from its results per problem: the last part of cp_apply_score, moved here.
create function private.cp_refresh_score(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
  where r.id = p_registration_id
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
$$;

revoke all on function private.cp_refresh_score(uuid) from public, anon, authenticated;

-- Adds one scored submission to the problem row and recomputes the team's leaderboard row.
create or replace function private.cp_apply_score(p_submission public.cp_submissions)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_accepted boolean := p_submission.verdict = 'accepted';
  -- A wrong attempt is any judged run that is not Accepted, whether or not it cost points.
  v_wrong boolean := p_submission.verdict not in ('accepted', 'internal_error', 'exec_format_error');
  v_partial numeric := private.cp_partial_points(
    p_submission.problem_id, p_submission.verdict, p_submission.passed, p_submission.total
  );
begin
  insert into public.cp_problem_scores as ps (
    registration_id, problem_id, points, best_partial, wrong_attempts, solved, solved_at,
    best_submission_id, best_time_ms, best_memory_kb, achieved_at
  )
  values (
    p_submission.registration_id,
    p_submission.problem_id,
    p_submission.score,
    v_partial,
    case when v_wrong then 1 else 0 end,
    v_accepted,
    case when v_accepted then p_submission.created_at end,
    case when v_accepted then p_submission.id end,
    case when v_accepted then p_submission.max_time_ms end,
    case when v_accepted then p_submission.max_memory_kb end,
    p_submission.created_at
  )
  on conflict (registration_id, problem_id) do update
    set points = ps.points + excluded.points,
        best_partial = greatest(ps.best_partial, excluded.best_partial),
        wrong_attempts = ps.wrong_attempts + excluded.wrong_attempts,
        solved = ps.solved or excluded.solved,
        solved_at = coalesce(ps.solved_at, excluded.solved_at),
        -- The first accepted run sets the stats; a later one replaces them only when it is faster
        -- (or as fast and lighter on memory).
        best_submission_id = case
          when excluded.solved and (
            not ps.solved
            or coalesce(excluded.best_time_ms, 2147483647) < coalesce(ps.best_time_ms, 2147483647)
            or (coalesce(excluded.best_time_ms, 2147483647) = coalesce(ps.best_time_ms, 2147483647)
                and coalesce(excluded.best_memory_kb, 2147483647) < coalesce(ps.best_memory_kb, 2147483647))
          ) then excluded.best_submission_id else ps.best_submission_id end,
        best_time_ms = case
          when excluded.solved and (
            not ps.solved
            or coalesce(excluded.best_time_ms, 2147483647) < coalesce(ps.best_time_ms, 2147483647)
            or (coalesce(excluded.best_time_ms, 2147483647) = coalesce(ps.best_time_ms, 2147483647)
                and coalesce(excluded.best_memory_kb, 2147483647) < coalesce(ps.best_memory_kb, 2147483647))
          ) then excluded.best_time_ms else ps.best_time_ms end,
        best_memory_kb = case
          when excluded.solved and (
            not ps.solved
            or coalesce(excluded.best_time_ms, 2147483647) < coalesce(ps.best_time_ms, 2147483647)
            or (coalesce(excluded.best_time_ms, 2147483647) = coalesce(ps.best_time_ms, 2147483647)
                and coalesce(excluded.best_memory_kb, 2147483647) < coalesce(ps.best_memory_kb, 2147483647))
          ) then excluded.best_memory_kb else ps.best_memory_kb end,
        achieved_at = excluded.achieved_at;

  perform private.cp_refresh_score(p_submission.registration_id);
end;
$$;

-- Accepted teams join the leaderboard on acceptance, except non-finalists once the final has started.
create or replace function private.cp_sync_scoreboard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'accepted' and exists (
    select 1 from public.competitions c
    where c.id = new.competition_id and c.type = 'competitive_programming'
  ) and not exists (
    select 1 from public.cp_sessions s
    where s.competition_id = new.competition_id and s.round = 'final' and not private.is_cp_finalist(new.id)
  ) then
    perform private.cp_refresh_score(new.id);
  elsif tg_op = 'UPDATE' and old.status = 'accepted' and new.status <> 'accepted' then
    delete from public.cp_scores where registration_id = new.id;
  end if;
  return null;
end;
$$;

-- A deleted problem takes its results with it. Only teams on the leaderboard: the others have no row to correct.
create function private.cp_problem_scores_refresh_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.cp_refresh_score(s.registration_id)
  from public.cp_scores s
  where s.registration_id in (select d.registration_id from deleted d);
  return null;
end;
$$;

revoke all on function private.cp_problem_scores_refresh_deleted() from public, anon, authenticated;

create trigger cp_problem_scores_refresh_deleted
  after delete on public.cp_problem_scores
  referencing old table as deleted
  for each statement execute function private.cp_problem_scores_refresh_deleted();

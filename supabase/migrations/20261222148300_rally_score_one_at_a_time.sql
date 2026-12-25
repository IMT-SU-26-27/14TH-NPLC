-- Two LOs recording a result for the same team at the same moment each added up the results without the other's: the
-- total stayed too low until the team's next result (9 of 40 tries on DEV). The second one now waits, then adds up both.
create or replace function private.rally_refresh_score(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- In its own statement: the update below must read the results after the wait, not from before it.
  perform 1 from public.rally_scores where registration_id = p_registration_id for update;
  update public.rally_scores s
  set total_points = totals.points, posts_finished = totals.posts, last_result_at = totals.last_at
  from (
    select coalesce(sum(points), 0)::integer as points, count(*)::integer as posts, max(recorded_at) as last_at
    from public.rally_results
    where registration_id = p_registration_id and voided_at is null
  ) totals
  where s.registration_id = p_registration_id;
end;
$$;

-- Totals that are already wrong. Only rows that change are written, so a frozen leaderboard and Realtime stay quiet.
select private.rally_refresh_score(s.registration_id)
from public.rally_scores s
where s.total_points <> (
  select coalesce(sum(rr.points), 0) from public.rally_results rr
  where rr.registration_id = s.registration_id and rr.voided_at is null
);

-- The LO's phone lost the answer to a save, an admin deleted that result, and the LO pressed the button again: the screen
-- said "Result saved" while the team had no result. The retry now says it was cancelled; a new scan saves normally.
create or replace function public.rally_record_result(p_post_id uuid, p_registration_id uuid, p_outcome public.rally_outcome, p_client_request_id uuid)
returns table(result_id uuid, outcome public.rally_outcome, points integer, recorded_at timestamp with time zone, undo_until timestamp with time zone)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_points integer;
  v_result public.rally_results;
begin
  perform private.rally_assert_can_record(p_post_id);
  perform private.rally_assert_team(p_post_id, p_registration_id);
  v_points := private.rally_points(p_post_id, p_outcome);

  insert into public.rally_results (registration_id, post_id, outcome, points, client_request_id, recorded_by)
  values (p_registration_id, p_post_id, p_outcome, v_points, p_client_request_id, v_uid)
  on conflict do nothing
  returning * into v_result;

  if v_result.id is null then
    -- A retry of the same request returns what was already saved instead of an error.
    select * into v_result from public.rally_results x
    where x.client_request_id = p_client_request_id
      and x.recorded_by = v_uid
      and x.registration_id = p_registration_id
      and x.post_id = p_post_id;
    if v_result.id is null then
      raise exception 'This team already has a result at this post' using errcode = '23505';
    end if;
    if v_result.voided_at is not null then
      raise exception 'This result was already cancelled' using errcode = 'P0001';
    end if;
  else
    insert into public.rally_result_log (result_id, registration_id, post_id, action, actor_id, new_outcome, new_points)
    values (v_result.id, p_registration_id, p_post_id, 'recorded', v_uid, p_outcome, v_points);
  end if;

  return query select v_result.id, v_result.outcome, v_result.points, v_result.recorded_at, v_result.recorded_at + private.rally_undo_window();
end;
$$;

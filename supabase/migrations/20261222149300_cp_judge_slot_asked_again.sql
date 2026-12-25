-- A request whose answer was lost on the way asks for its judge slot again. It may already have got the slot, so it is told
-- so (0) instead of a place in line that never comes. Only that check is new.
create or replace function public.cp_take_judge_slot(p_id uuid, p_max integer, p_lease_seconds integer)
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_registration_id uuid;
  v_arrived_at timestamptz;
  v_started_at timestamptz;
  v_head uuid;
  v_position integer;
begin
  perform pg_advisory_xact_lock(hashtext('public.cp_judge_queue'));

  delete from public.cp_judge_queue q where private.cp_judge_request_is_dead(q);

  update public.cp_judge_queue set seen_at = now() where id = p_id
  returning registration_id, arrived_at, started_at into v_registration_id, v_arrived_at, v_started_at;
  if not found then
    return -1;
  end if;
  if v_started_at is not null then
    return 0;
  end if;

  select q.id into v_head
  from public.cp_judge_queue q
  where q.started_at is null
    and (
      q.registration_id is null
      or not exists (
        select 1 from public.cp_judge_queue a
        where a.registration_id = q.registration_id and a.started_at is not null
      )
    )
  order by q.arrived_at, q.id
  limit 1;

  if v_head = p_id and (select count(*) from public.cp_judge_queue where started_at is not null) < p_max then
    update public.cp_judge_queue
    set started_at = now(), lease_until = now() + make_interval(secs => p_lease_seconds)
    where id = p_id;
    return 0;
  end if;

  select count(*)::integer + 1 into v_position
  from public.cp_judge_queue q
  where q.started_at is null and (q.arrived_at, q.id) < (v_arrived_at, p_id);
  return v_position;
end;
$$;

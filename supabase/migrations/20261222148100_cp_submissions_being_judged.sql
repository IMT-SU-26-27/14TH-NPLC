-- How many submissions of a competition still wait for or use Judge0. Until it is 0 the standings of an ended round are
-- not final, so the admin page waits for it before the final starts. Which rows were left behind by a crashed request is
-- now one rule, used by the queue itself and by this count: after the contest nobody calls the queue to delete them.
create function private.cp_judge_request_is_dead(q public.cp_judge_queue)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case when q.started_at is null then q.seen_at < now() - interval '30 seconds' else q.lease_until < now() end;
$$;

revoke all on function private.cp_judge_request_is_dead(public.cp_judge_queue) from public, anon, authenticated;
grant execute on function private.cp_judge_request_is_dead(public.cp_judge_queue) to service_role;

create function public.cp_submissions_being_judged(p_competition_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.cp_judge_queue q
  join public.registrations r on r.id = q.registration_id
  where q.kind = 'submit' and r.competition_id = p_competition_id and not private.cp_judge_request_is_dead(q);
$$;

revoke all on function public.cp_submissions_being_judged(uuid) from public, anon, authenticated;
grant execute on function public.cp_submissions_being_judged(uuid) to service_role;

-- Only the delete changed: it uses the shared rule.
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
  v_head uuid;
  v_position integer;
begin
  perform pg_advisory_xact_lock(hashtext('public.cp_judge_queue'));

  delete from public.cp_judge_queue q where private.cp_judge_request_is_dead(q);

  update public.cp_judge_queue set seen_at = now() where id = p_id
  returning registration_id, arrived_at into v_registration_id, v_arrived_at;
  if not found then
    return -1;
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

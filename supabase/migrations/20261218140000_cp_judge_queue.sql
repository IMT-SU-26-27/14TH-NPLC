-- Web-side judge queue (18 Dec 2026). Every Run and Submit used to go straight to Judge0, so 50 teams submitting at
-- once put 500 jobs on 2 workers, and anyone whose results took longer than 90 s got "judge unavailable" and lost the
-- submission. Now a request waits here first, in arrival order, and only JUDGE0_MAX_CONCURRENT of them (2 on the SU
-- VPS, which runs COUNT=2 workers) are in Judge0 at a time. The 90 s judging deadline starts when a request gets its
-- slot, not when it arrives.
--
-- A row lives only while its server action is waiting or judging, and is deleted when it finishes. Rows left behind by
-- a crashed request expire: a waiting row 30 s after its last check, a judging row when its lease runs out.

create table public.cp_judge_queue (
  id uuid primary key default gen_random_uuid(),
  -- Null for an admin's preview Run, which has no team but still uses Judge0.
  registration_id uuid references public.registrations (id) on delete cascade,
  kind text not null check (kind in ('run', 'submit')),
  arrived_at timestamptz not null default clock_timestamp(),
  seen_at timestamptz not null default clock_timestamp(),
  started_at timestamptz,
  lease_until timestamptz
);

create index cp_judge_queue_waiting_idx on public.cp_judge_queue (arrived_at, id) where started_at is null;
-- One judging at a time per team, so a team's submissions are scored in the order they arrived.
create unique index cp_judge_queue_one_active_per_team on public.cp_judge_queue (registration_id)
  where started_at is not null;

alter table public.cp_judge_queue enable row level security;
-- No policies: only the server (service role) reads or writes it.
grant all on table public.cp_judge_queue to service_role;

-- Tries to start judging queued row p_id. Returns 0 when the slot was granted, the row's place in the queue (1 = next)
-- while it must keep waiting, or -1 when the row is gone (expired after the caller stopped checking).
-- The row starts only if fewer than p_max rows are judging and it is the oldest waiting row whose team has nothing
-- being judged. Calls are serialized by an advisory lock, so two waiters can never both take the last slot.
create function public.cp_take_judge_slot(p_id uuid, p_max integer, p_lease_seconds integer)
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

  delete from public.cp_judge_queue
  where (started_at is not null and lease_until < now())
     or (started_at is null and seen_at < now() - interval '30 seconds');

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

revoke all on function public.cp_take_judge_slot(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.cp_take_judge_slot(uuid, integer, integer) to service_role;

-- The deadline now counts from arrival. The server sets created_at to the time the request reached the queue, so a
-- submission that arrived before scheduled_end_at is kept even if it waited in the queue past the old 2-minute grace.
-- Saving is still refused 15 minutes after the end, which bounds how long a queue may drain. A created_at in the
-- future is pulled back to now(). Pause and an admin ending the contest early behave as in 20261217120000.
create or replace function private.cp_submissions_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_competition_id uuid;
  v_end timestamptz;
  v_status public.cp_session_status;
  v_ended_at timestamptz;
begin
  if new.created_at is null or new.created_at > now() then
    new.created_at := now();
  end if;

  select p.competition_id into v_competition_id from public.cp_problems p where p.id = new.problem_id;
  if not exists (
    select 1 from public.registrations r
    where r.id = new.registration_id and r.competition_id = v_competition_id and r.status = 'accepted'
  ) then
    raise exception 'This team is not accepted in this competition' using errcode = '42501';
  end if;

  select s.scheduled_end_at, s.status, s.ended_at
  into v_end, v_status, v_ended_at
  from public.cp_sessions s
  where s.competition_id = v_competition_id;
  if not found or not (
    v_status in ('live', 'paused')
    or (v_status = 'ended' and v_end is not null and v_ended_at >= v_end)
  ) then
    raise exception 'The contest is not running' using errcode = 'P0001';
  end if;
  if v_end is not null and (new.created_at > v_end or now() > v_end + interval '15 minutes') then
    raise exception 'The contest time is over' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

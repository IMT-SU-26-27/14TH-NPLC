-- Keep code that arrived before the deadline but finished judging after it (audit, 17 Dec 2026).
-- The server action refuses a submission that arrives after scheduled_end_at, then judges for up to 90 s before it
-- inserts. cp_submissions_check allowed 2 minutes of grace for that, but only while the session was 'live', and the
-- first participant timer to reach zero calls cp_finish_if_time_up, which ends the session at the deadline. So the
-- grace never applied and an on-time submission still being judged was refused as "not running".
-- Now an ended session also accepts inserts for 2 minutes after its end time, but only when it ended because the
-- time ran out (ended_at >= scheduled_end_at). A contest the admin ends early still refuses at once.

create or replace function private.cp_submissions_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_competition_id uuid;
  v_cooldown smallint;
  v_end timestamptz;
  v_status public.cp_session_status;
  v_ended_at timestamptz;
begin
  select p.competition_id into v_competition_id from public.cp_problems p where p.id = new.problem_id;

  if not exists (
    select 1 from public.registrations r
    where r.id = new.registration_id and r.competition_id = v_competition_id and r.status = 'accepted'
  ) then
    raise exception 'This team is not accepted in this competition' using errcode = '42501';
  end if;

  select s.submission_cooldown_seconds, s.scheduled_end_at, s.status, s.ended_at
  into v_cooldown, v_end, v_status, v_ended_at
  from public.cp_sessions s
  where s.competition_id = v_competition_id;

  if not found or not (
    v_status = 'live'
    or (v_status = 'ended' and v_end is not null and v_ended_at >= v_end)
  ) then
    raise exception 'The contest is not running' using errcode = 'P0001';
  end if;

  if v_end is not null and now() > v_end + interval '2 minutes' then
    raise exception 'The contest time is over' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.cp_submissions s
    where s.registration_id = new.registration_id
      and s.created_at > now() - make_interval(secs => v_cooldown)
  ) then
    raise exception 'Please wait % seconds between submissions', v_cooldown using errcode = 'P0001';
  end if;

  return new;
end;
$$;

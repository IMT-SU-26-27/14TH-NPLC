-- The submission cooldown counts from arrival, not from saving (review, 17 Dec 2026).
-- cp_submissions_check also refused a row saved within submission_cooldown_seconds of the team's previous row. But a
-- row is saved after judging, which takes 30-60 s when Judge0 is busy: a submission that arrived 20 s after the last
-- one, and was judged and saved 10 s after it, was refused as "Please wait" and its judged result was lost.
-- Arrival is already limited atomically by cp_claim_judge (one Submit per cooldown, at least 5 s, per team), and only
-- the service role can insert into cp_submissions (no insert policy), so the check on save is dropped. Everything
-- else is as in 20261217100000.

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
    v_status = 'live'
    or (v_status = 'ended' and v_end is not null and v_ended_at >= v_end)
  ) then
    raise exception 'The contest is not running' using errcode = 'P0001';
  end if;

  if v_end is not null and now() > v_end + interval '2 minutes' then
    raise exception 'The contest time is over' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

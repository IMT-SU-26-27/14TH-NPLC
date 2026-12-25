-- A pause no longer throws away code that was already being judged (review, 17 Dec 2026).
-- Rows are saved after judging. If the admin paused the contest while a submission was in Judge0, the save was refused
-- as "not running" and the judged result was lost. A paused session now accepts the save too. New submissions still
-- cannot start during a pause: the server action only lets a team Run or Submit while the session is live.
-- Everything else is as in 20261217110000.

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
    v_status in ('live', 'paused')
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

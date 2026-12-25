-- A submission sent before an admin ended the contest early was refused if it was still being judged, although the same
-- submission is kept when the contest ends by itself. Both now follow one rule: sent before the end and saved within 15
-- minutes of it. "The end" is scheduled_end_at, or ended_at when an admin ended the contest before that.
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
  if not found or v_status not in ('live', 'paused', 'ended') then
    raise exception 'The contest is not running' using errcode = 'P0001';
  end if;
  if v_status = 'ended' then
    v_end := least(v_end, v_ended_at);
  end if;
  if new.created_at > v_end or now() > v_end + interval '15 minutes' then
    raise exception 'The contest time is over' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

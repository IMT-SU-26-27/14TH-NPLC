-- A preliminary submission saved at the moment an admin started the final could pass the round check, then add its points
-- after cp_start_final had cleared the scores: the team began the final with preliminary points, or its last submission
-- was missing from the archived preliminary standings. The check now locks the session row until the submission is saved.
-- "For key share" only conflicts with the "for update" of cp_start_final (and a delete), so submissions do not wait for
-- each other or for a pause.
create or replace function private.cp_submissions_check_round()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_problem_round public.cp_round;
  v_session_round public.cp_round;
begin
  select p.round, s.round into v_problem_round, v_session_round
  from public.cp_problems p
  join public.cp_sessions s on s.competition_id = p.competition_id
  where p.id = new.problem_id
  for key share of s;

  if v_problem_round is distinct from v_session_round then
    raise exception 'This problem is not part of the current round' using errcode = 'P0001';
  end if;
  if v_session_round = 'final' and not private.is_cp_finalist(new.registration_id) then
    raise exception 'This team is not in the final' using errcode = '42501';
  end if;
  return new;
end;
$$;

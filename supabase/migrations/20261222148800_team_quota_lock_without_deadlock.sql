-- "For update" on the competition also blocks every insert that refers to it. Accepting a team at the moment a submission
-- froze the leaderboard (which writes the snapshot) made the two wait for each other, and one of them failed.
-- "For no key update" still lets one quota check run at a time, but no longer blocks those inserts.
create or replace function private.assert_team_quota(p_competition_id uuid, p_registration_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_count integer;
begin
  select c.max_teams into v_max from public.competitions c where c.id = p_competition_id for no key update;
  if v_max is null then
    return;
  end if;

  select count(*) into v_count
  from public.registrations r
  where r.competition_id = p_competition_id
    and r.status <> 'rejected'
    and (p_registration_id is null or r.id <> p_registration_id);

  if v_count >= v_max then
    raise exception 'The team quota for this competition is full' using errcode = 'P0001', hint = 'team_quota_full';
  end if;
end;
$$;

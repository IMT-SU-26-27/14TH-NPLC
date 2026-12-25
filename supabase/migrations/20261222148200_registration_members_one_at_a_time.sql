-- Two people joining the last seat of a team at the same moment both saw a free seat and both got in (8 of 40 tries on
-- DEV). A new member now locks the team first, so the second one counts the first. Only the "for no key update" is new.
create or replace function private.registration_members_prepare()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_leader_id uuid;
  v_max smallint;
  v_count integer;
begin
  if tg_op = 'UPDATE' then
    if new.registration_id <> old.registration_id then
      raise exception 'A member cannot be moved to another team' using errcode = '42501';
    end if;
    if new.is_leader <> old.is_leader and not private.is_trusted() and not private.is_admin() then
      raise exception 'Only an admin can change the team leader' using errcode = '42501';
    end if;
  else
    perform 1 from public.registrations where id = new.registration_id for no key update;
  end if;

  select r.competition_id, r.leader_id into new.competition_id, v_leader_id
  from public.registrations r
  where r.id = new.registration_id;

  new.email := lower(btrim(new.email));
  new.full_name := btrim(new.full_name);

  if new.is_leader then
    new.user_id := v_leader_id;
  elsif new.user_id = v_leader_id then
    raise exception 'The leader is already on this team' using errcode = '23505';
  end if;

  if tg_op = 'INSERT' then
    select c.max_members into v_max from public.competitions c where c.id = new.competition_id;
    select count(*) into v_count from public.registration_members m where m.registration_id = new.registration_id;
    if v_count >= v_max then
      raise exception 'This team already has the maximum of % members', v_max using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

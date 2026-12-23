-- The leaderboard policies call these for every subscriber on every score change. A SQL function that is security definer
-- plans its query again on each call; plpgsql keeps the plan (six checks went from 0.86 ms to 0.1 ms). Same rules, so who
-- may read what does not change. is_cp_participant also looks up the user's own teams instead of asking is_team_member()
-- for every accepted team in turn.

create or replace function private.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
    select exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'admin'
    )
  );
end;
$$;

create or replace function private.is_disqualified(p_registration_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
    select exists (select 1 from public.registrations where id = p_registration_id and disqualified_at is not null)
  );
end;
$$;

create or replace function private.is_rally_participant(p_competition_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
    select exists (
      select 1 from public.registration_members m
      join public.registrations r on r.id = m.registration_id
      where m.user_id = (select auth.uid()) and r.competition_id = p_competition_id and r.status = 'accepted'
    )
  );
end;
$$;

create or replace function private.rally_is_frozen(p_competition_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
    select coalesce((select leaderboard_frozen_at is not null from public.rally_sessions where competition_id = p_competition_id), false)
  );
end;
$$;

create or replace function private.is_cp_participant(p_competition_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
    select exists (
      select 1 from public.registrations r
      where r.competition_id = p_competition_id
        and r.status = 'accepted'
        and (
          r.leader_id = (select auth.uid())
          or r.id in (select m.registration_id from public.registration_members m where m.user_id = (select auth.uid()))
        )
    )
  );
end;
$$;

create or replace function private.cp_participant_leaderboard(p_competition_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
    select case
      when s.status = 'ended' then null
      when s.leaderboard_frozen_at is not null then 'frozen'
      else 'live'
    end
    from public.cp_sessions s
    where s.competition_id = p_competition_id
  );
end;
$$;

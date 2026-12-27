-- After the finalists of the preliminary are announced, participants can read the final standings (without
-- disqualified teams, as before). Between the end and the announcement, and once the final has started, they stay closed.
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
      when s.status = 'ended' and s.round = 'preliminary' and s.finalists_announced_at is not null then 'live'
      when s.status = 'ended' then null
      when s.leaderboard_frozen_at is not null then 'frozen'
      else 'live'
    end
    from public.cp_sessions s
    where s.competition_id = p_competition_id
  );
end;
$$;

-- Participants read cp_problems only while the contest is live. The standings and the team's submission history need the
-- names afterwards: this returns those of a finished round and nothing else of the problem. The final's go to finalists only.
create function public.cp_problem_names(p_competition_id uuid)
returns table (id uuid, round public.cp_round, level integer, title text, title_en text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.round, p.level, p.title, p.title_en
  from public.cp_problems p
  join public.cp_sessions s on s.competition_id = p.competition_id
  where p.competition_id = p_competition_id
    and p.is_published
    and private.is_cp_participant(p.competition_id)
    and case p.round
      when 'preliminary' then s.status = 'ended' or s.round = 'final'
      else s.status = 'ended' and s.round = 'final' and exists (
        select 1 from public.cp_finalists f
        where f.competition_id = p.competition_id and private.is_team_member(f.registration_id)
      )
    end
  order by p.round, p.level;
$$;
revoke all on function public.cp_problem_names(uuid) from public, anon;
grant execute on function public.cp_problem_names(uuid) to authenticated;

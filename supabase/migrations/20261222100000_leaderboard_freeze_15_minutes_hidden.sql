-- Lecturers' request (meeting of 18 Dec 2026, confirmed by the Tech lead on 22 Dec): the participants' leaderboard of
-- the CP contest and of the Rally Games closes 15 minutes before the end (was 60), and while it is frozen
-- participants see no standings at all. The page shows a blurred placeholder; these policies are what keeps the real
-- standings out of the browser, also for someone who queries Supabase directly.

create or replace function private.leaderboard_freeze_minutes()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 15;
$$;

-- CP: a team may read only its own line, without a rank (the problem list summary uses it).
drop policy "cp_leaderboard_snapshots: admin, or participants while frozen" on public.cp_leaderboard_snapshots;
create policy "cp_leaderboard_snapshots: admin, or own team while frozen" on public.cp_leaderboard_snapshots
  for select to authenticated
  using (
    (select private.is_admin())
    or (
      private.is_team_member(registration_id)
      and private.cp_participant_leaderboard(competition_id) = 'frozen'
      and not private.is_disqualified(registration_id)
    )
  );

drop policy "rally_snapshots: admin, or participants while frozen" on public.rally_leaderboard_snapshots;
create policy "rally_snapshots: admin only" on public.rally_leaderboard_snapshots
  for select to authenticated
  using ((select private.is_admin()));

-- Two gaps in the automatic freeze of the CP leaderboard (20261110220000):
-- * The cut-off was compared with the wall clock, which keeps running during a pause while the end time only moves on
--   resume. A 50-minute pause in the middle of a contest closed the leaderboard with an hour still to play. While
--   paused, the contest's clock now stands at paused_at.
-- * Starting a contest again clears the old freeze. In a contest no longer than the freeze itself, that was taken for
--   an admin opening the leaderboard after the cut-off, so it never closed. Only an unfreeze without a status change
--   counts as that now.

create or replace function private.cp_auto_freeze(p_competition_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cp_sessions
  set leaderboard_frozen_at = private.leaderboard_auto_freeze_at(scheduled_end_at),
      leaderboard_frozen_auto = true
  where competition_id = p_competition_id
    and status in ('live', 'paused')
    and leaderboard_frozen_at is null
    and leaderboard_released_at is null
    and scheduled_end_at is not null
    and coalesce(paused_at, now()) >= private.leaderboard_auto_freeze_at(scheduled_end_at);
end;
$$;

create or replace function private.cp_sessions_track_freeze()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'live' and old.status not in ('live', 'paused') then
    new.leaderboard_released_at := null;
  end if;
  if new.leaderboard_frozen_at is distinct from old.leaderboard_frozen_at then
    if new.leaderboard_frozen_auto is not distinct from old.leaderboard_frozen_auto then
      new.leaderboard_frozen_auto := false;
    end if;
    if new.leaderboard_frozen_at is null and new.status = old.status and new.scheduled_end_at is not null
      and coalesce(new.paused_at, now()) >= private.leaderboard_auto_freeze_at(new.scheduled_end_at) then
      new.leaderboard_released_at := now();
    end if;
  end if;
  return new;
end;
$$;

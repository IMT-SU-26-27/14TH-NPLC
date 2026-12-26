-- Nusantara War: open admin pages follow what other admins and LOs do, a team in a started game stays in it, and two rare
-- mistakes in the points game.

-- ----- The admin pages' own signal -----

-- 'admin' = a correction request, an event, a round's length, the settings or the team list changed. Only admins see it:
-- on 'game' it would make every phone load again.
insert into public.nw_live (id) values ('admin');
alter policy "nw_live: own team, or shared" on public.nw_live
  using ((registration_id is null and id <> 'admin') or private.is_team_member(registration_id) or (select private.is_admin()));

create function private.nw_touch_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_touch('admin');
  return null;
end;
$$;
revoke all on function private.nw_touch_admin() from public;
-- For each row: a statement trigger also fires for an update of no rows, which the ticker does every 5 seconds.
create trigger nw_corrections_touch after insert or update or delete on public.nw_corrections for each row execute function private.nw_touch_admin();
create trigger nw_events_touch after insert or update or delete on public.nw_events for each row execute function private.nw_touch_admin();
create trigger nw_rounds_touch_admin after update of duration_sec, value_multiplier on public.nw_rounds for each statement
  execute function private.nw_touch_admin();
create trigger nw_game_touch after update of settings, leaderboard_mode on public.nw_game for each statement execute function private.nw_touch_admin();
create trigger nw_teams_touch after insert on public.nw_teams for each statement execute function private.nw_touch_admin();

-- ----- A team in a started game -----

-- Rejected, it would keep playing and stay in the ranking; deleted, its money and history would be gone. Disqualifying it
-- does work. Resetting the game lifts this. Before the game starts, a rejected team leaves it; accepted again, it comes
-- back with the next team setup.
create function private.nw_keep_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.nw_teams where registration_id = old.id) then
    -- The game lock first, like every action in the game: a round can't start in between, and nothing deadlocks.
    perform 1 from public.nw_game where id = 1 for update;
    if exists (select 1 from public.nw_rounds where status <> 'pending') then
      raise exception 'This team is playing Nusantara War' using errcode = '23503';
    end if;
    delete from public.nw_teams where registration_id = old.id;
    perform private.nw_touch('admin');
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function private.nw_keep_team() from public;
create trigger registrations_nw_keep_team before delete on public.registrations for each row execute function private.nw_keep_team();
create trigger registrations_nw_keep_team_accepted before update of status on public.registrations for each row
  when (old.status = 'accepted' and new.status <> 'accepted') execute function private.nw_keep_team();

-- The team's phone shows a replaced QR at once. The unique constraint becomes an index with a condition: Postgres then
-- doesn't lock the team against foreign key checks for a new QR, which could deadlock with an attack on that team.
alter table public.registrations drop constraint registrations_rally_qr_token_key;
create unique index registrations_rally_qr_token_key on public.registrations (rally_qr_token) where rally_qr_token is not null;

create function private.nw_touch_qr()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_touch(new.id::text);
  return null;
end;
$$;
revoke all on function private.nw_touch_qr() from public;
create trigger registrations_nw_touch_qr after update of rally_qr_token on public.registrations for each row
  when (old.rally_qr_token is distinct from new.rally_qr_token) execute function private.nw_touch_qr();

-- ----- The points game -----

-- Locks the registration: a team being accepted has no leaderboard row to lock yet, and a correction at that moment left
-- its total wrong.
create or replace function private.rally_refresh_score(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- In its own statement: the update below must read the results after the wait, not from before it.
  perform 1 from public.registrations where id = p_registration_id for no key update;
  update public.rally_scores s
  set total_points = totals.points, posts_finished = totals.posts, last_result_at = totals.last_at
  from (
    select coalesce(sum(points), 0)::integer as points, count(*)::integer as posts, max(recorded_at) as last_at
    from public.rally_results
    where registration_id = p_registration_id and voided_at is null
  ) totals
  where s.registration_id = p_registration_id;
end;
$$;

-- A retry is looked up first, so it is also answered after the session closed. With another outcome it is refused:
-- the screen said "Win saved" after the LO had pressed Lose.
create or replace function public.rally_record_result(p_post_id uuid, p_registration_id uuid, p_outcome public.rally_outcome, p_client_request_id uuid)
returns table(result_id uuid, outcome public.rally_outcome, points integer, recorded_at timestamp with time zone, undo_until timestamp with time zone)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_points integer;
  v_result public.rally_results;
begin
  -- The second time only when the same request was saved between the lookup and the insert.
  for i in 1..2 loop
    select * into v_result from public.rally_results x
    where x.client_request_id = p_client_request_id
      and x.recorded_by = v_uid
      and x.registration_id = p_registration_id
      and x.post_id = p_post_id;
    if found then
      if v_result.voided_at is not null then
        raise exception 'This result was already cancelled' using errcode = 'P0001';
      end if;
      exit when v_result.outcome = p_outcome;
    end if;
    if found or i = 2 then
      raise exception 'This team already has a result at this post' using errcode = '23505';
    end if;

    perform private.rally_assert_can_record(p_post_id);
    perform private.rally_assert_team(p_post_id, p_registration_id);
    v_points := private.rally_points(p_post_id, p_outcome);
    insert into public.rally_results (registration_id, post_id, outcome, points, client_request_id, recorded_by)
    values (p_registration_id, p_post_id, p_outcome, v_points, p_client_request_id, v_uid)
    on conflict do nothing
    returning * into v_result;
    if found then
      insert into public.rally_result_log (result_id, registration_id, post_id, action, actor_id, new_outcome, new_points)
      values (v_result.id, p_registration_id, p_post_id, 'recorded', v_uid, p_outcome, v_points);
      exit;
    end if;
  end loop;

  return query select v_result.id, v_result.outcome, v_result.points, v_result.recorded_at, v_result.recorded_at + private.rally_undo_window();
end;
$$;

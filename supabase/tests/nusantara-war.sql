-- Plays one Nusantara War round against the real functions and checks the rules. Everything runs in one
-- transaction and is rolled back. Time is simulated by moving the round's clock anchor back.
-- Run on a local database with every migration applied (never on DEV or production):
--   psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/nusantara-war.sql
-- It prints "nusantara-war: all checks passed" or stops at the first failed check.

begin;

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true),
         set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'FAILED: %', p_what;
  end if;
end;
$$;

-- Runs p_sql and checks it fails with nw:<p_code>. Its changes are undone either way.
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FAILED: expected nw:% from %', p_code, p_sql;
exception when others then
  if sqlerrm <> 'nw:' || p_code then
    raise exception 'FAILED: expected nw:% from %, got %', p_code, p_sql, sqlerrm;
  end if;
end;
$$;

create function pg_temp.cash(p_code text) returns integer language sql as $$
  select cash from public.nw_teams where code = p_code;
$$;

create function pg_temp.reg(p_code text) returns uuid language sql as $$
  select registration_id from public.nw_teams where code = p_code;
$$;

-- Moves the running round's clock so that p_sec game seconds have passed.
create function pg_temp.at_second(p_sec integer) returns void language sql as $$
  update public.nw_rounds set clock_offset_sec = 0, clock_anchor = now() - make_interval(secs => p_sec)
  where number = (select current_round from public.nw_game where id = 1);
  -- now() is fixed inside one transaction, so the once-a-second limit on polling would skip the catch-up.
  update public.nw_game set settled_at = null where id = 1;
$$;

-- The API refuses an update or delete without a where clause (safeupdate, which only the API's login role loads), so
-- a function that has one works here and fails on the site.
select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
    regexp_matches(p.prosrc, '^\s*(?:update|delete from) public\.nw_[^;]*;', 'gn') as statement
  where n.nspname in ('public', 'private') and p.proname like 'nw\_%' and statement[1] !~ '\mwhere\M'
), 'every update and delete has a where clause');

-- ----- Setup: an admin, a post LO, three accepted teams of a Rally competition -----

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000a1', 'nw-admin@test.local', '{"full_name":"Admin"}'),
  ('00000000-0000-4000-8000-0000000000b1', 'nw-lo@test.local', '{"full_name":"LO"}'),
  ('00000000-0000-4000-8000-0000000000c1', 'nw-p1@test.local', '{"full_name":"P1"}'),
  ('00000000-0000-4000-8000-0000000000c2', 'nw-p2@test.local', '{"full_name":"P2"}'),
  ('00000000-0000-4000-8000-0000000000c3', 'nw-p3@test.local', '{"full_name":"P3"}');
update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set role = 'lo' where id = '00000000-0000-4000-8000-0000000000b1';

insert into public.competitions (id, name, slug, type)
values ('00000000-0000-4000-8000-0000000000d1', 'NW Test Rally', 'nw-test-rally', 'logic');
update public.nw_game set competition_id = '00000000-0000-4000-8000-0000000000d1' where id = 1;

insert into public.registrations (id, competition_id, leader_id, team_name, status) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', 'Alpha', 'accepted'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c2', 'Bravo', 'accepted'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c3', 'Charlie', 'accepted');
insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', true, 'P1', 'nw-p1@test.local', '081200000000', '9100000001'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c2', true, 'P2', 'nw-p2@test.local', '081200000000', '9100000002'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c3', true, 'P3', 'nw-p3@test.local', '081200000000', '9100000003');

insert into public.rally_posts (id, competition_id, name, nw_explanation) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000d1', 'Pos Satu', 'Susun menara.'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000d1', 'Pos Dua', '');
insert into public.rally_post_assignments (post_id, lo_id) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000b1'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000b1');

-- The functions decide access from auth.uid(), so act_as() is enough; the checks read the tables directly.

-- ----- Admin: teams and round 1 -----

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select public.nw_setup_teams();
select pg_temp.check((select count(*) from public.nw_teams) = 3, 'three teams set up');
select pg_temp.check(pg_temp.cash('T01') = 300000 and pg_temp.cash('T03') = 300000, 'starting money');
select pg_temp.fails($$select public.nw_region_buy(null, pg_temp.reg('T01'), 1::smallint)$$, 'round_not_started');
select public.nw_start_round(1::smallint);
select pg_temp.fails($$select public.nw_start_round(2::smallint)$$, 'round_in_progress');

-- ----- A participant sees only their own team -----

select pg_temp.act_as('00000000-0000-4000-8000-0000000000c1');
select pg_temp.check((public.nw_my_team() ->> 'code') = 'T01', 'phone shows the own team');
do $$ begin
  perform public.nw_booth_team('region', 'T02');
  raise exception 'FAILED: a participant used a booth';
exception when insufficient_privilege then null;
end $$;

-- ----- Post: two slots, one post at a time, rewards -----

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b1');
select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 'T01');
select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 't02');
select pg_temp.fails($$select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 'T03')$$, 'slots_full');
select pg_temp.fails($$select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f2', 'T01')$$, 'team_busy');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000c1');
select pg_temp.check((public.nw_my_team() -> 'post' ->> 'explanation') = 'Susun menara.', 'phone shows the post explanation while in the slot');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b1');
update public.nw_game set settings = settings || '{"pos_drop_chance": 0}' where id = 1;
select public.nw_pos_save('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f1',
  jsonb_build_object(pg_temp.reg('T01'), 'win', pg_temp.reg('T02'), 'lose'));
select pg_temp.check(pg_temp.cash('T01') = 330000 and pg_temp.cash('T02') = 307500, 'post rewards: win 30000, lose 7500');
select pg_temp.check(not exists (select 1 from public.nw_pos_slots), 'saving empties the slots');
-- The same save again (a retry) changes nothing.
select public.nw_pos_save('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f1',
  jsonb_build_object(pg_temp.reg('T01'), 'win', pg_temp.reg('T02'), 'lose'));
select pg_temp.check(pg_temp.cash('T01') = 330000, 'a repeated key does not pay twice');
-- The same key with another outcome is refused, not answered as if it was saved.
select pg_temp.fails($$select public.nw_pos_save('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f1',
  jsonb_build_object(pg_temp.reg('T01'), 'lose', pg_temp.reg('T02'), 'win'))$$, 'already_sent');

-- ----- Regions -----

select public.nw_region_buy(null, pg_temp.reg('T01'), (select id from public.nw_regions where size = 'small' order by id limit 1));
select public.nw_region_buy(null, pg_temp.reg('T01'), (select id from public.nw_regions where size = 'small' order by id offset 1 limit 1));
select public.nw_region_buy(null, pg_temp.reg('T02'), (select id from public.nw_regions where size = 'small' order by id offset 2 limit 1));
select pg_temp.check(pg_temp.cash('T01') = 130000 and pg_temp.cash('T02') = 207500, 'small regions cost 100000');
select pg_temp.fails(format($$select public.nw_region_buy(null, %L, (select id from public.nw_regions where size = 'small' order by id limit 1))$$, pg_temp.reg('T03')), 'region_taken');
select pg_temp.fails(format($$select public.nw_region_buy(null, %L, (select id from public.nw_regions where size = 'large' order by id limit 1))$$, pg_temp.reg('T02')), 'insufficient_cash');

-- ----- Items and inventory -----

select public.nw_item_trade('00000000-0000-4000-8000-000000000102', pg_temp.reg('T01'), (select id from public.nw_items where name = 'Attack 50'), 1);
select public.nw_item_trade('00000000-0000-4000-8000-000000000102', pg_temp.reg('T01'), (select id from public.nw_items where name = 'Attack 50'), 1);
select pg_temp.check(pg_temp.cash('T01') = 45000, 'Attack 50 costs 85000, bought once despite the retry');
select pg_temp.check(private.nw_capacity(pg_temp.reg('T01')) = 20, 'capacity 10 + 5 per small region');
select pg_temp.fails(format($$select public.nw_item_trade(null, %L, (select id from public.nw_items where name = 'Attack 10'), 11)$$, pg_temp.reg('T03')), 'inventory_full');

-- ----- Attacks -----

-- T03 owns no region, so it may not attack one.
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select public.nw_adjust_items(null, pg_temp.reg('T03'), (select id from public.nw_items where name = 'Attack 50'), 2, 'test');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b1');
select pg_temp.fails(format($$select public.nw_attack_region(null, %L, (select id from public.nw_regions where owner_id = %L), %L, (select jsonb_build_object(id, 1) from public.nw_items where name = 'Attack 50'))$$,
  pg_temp.reg('T03'), pg_temp.reg('T02'), pg_temp.reg('T02')), 'attack_requirement');
-- The owner the booth saw is stale: Oops, and no item is used.
select pg_temp.fails(format($$select public.nw_attack_region(null, %L, (select id from public.nw_regions where owner_id = %L), %L, (select jsonb_build_object(id, 1) from public.nw_items where name = 'Attack 50'))$$,
  pg_temp.reg('T01'), pg_temp.reg('T02'), pg_temp.reg('T03')), 'region_changed');
-- T01 owns two regions: Attack 50 takes a small region (HP 50).
select public.nw_attack_region(null, pg_temp.reg('T01'), (select id from public.nw_regions where owner_id = pg_temp.reg('T02')), pg_temp.reg('T02'),
  (select jsonb_build_object(id, 1) from public.nw_items where name = 'Attack 50'));
select pg_temp.check((select count(*) from public.nw_regions where owner_id = pg_temp.reg('T01')) = 3, 'region captured');
select pg_temp.check(not exists (select 1 from public.nw_inventory where registration_id = pg_temp.reg('T01')), 'the attack item is used');
select pg_temp.check(exists (select 1 from public.nw_notifications where registration_id = pg_temp.reg('T02') and kind = 'region_lost'), 'the old owner is told');

-- T03 hits T02 for 100: KO, 45% of its money is lost, HP refills.
select public.nw_attack_team(null, pg_temp.reg('T03'), pg_temp.reg('T02'), (select jsonb_build_object(id, 2) from public.nw_items where name = 'Attack 50'));
select pg_temp.check(pg_temp.cash('T02') = 207500 - floor(207500 * 0.45), 'KO loses 45% of the money');
select pg_temp.check((select hp from public.nw_teams where code = 'T02') = 100, 'HP refills after KO');
select pg_temp.fails(format($$select public.nw_attack_team(null, %L, %L, '{}')$$, pg_temp.reg('T03'), pg_temp.reg('T03')), 'self_attack');

-- ----- Defense -----

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select public.nw_adjust_items(null, pg_temp.reg('T02'), (select id from public.nw_items where name = 'Shield +20'), 2, 'test');
select public.nw_adjust_items(null, pg_temp.reg('T02'), (select id from public.nw_items where name = 'Heal +30 HP'), 1, 'test');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b1');
select public.nw_shield(null, pg_temp.reg('T02'), (select jsonb_build_object(id, 2) from public.nw_items where name = 'Shield +20'));
select pg_temp.check((select shield from public.nw_teams where code = 'T02') = 40, 'two shields stack to 40');
select pg_temp.fails(format($$select public.nw_heal(null, %L, (select id from public.nw_items where name = 'Heal +30 HP'))$$, pg_temp.reg('T02')), 'hp_full');

-- ----- Investment -----

select pg_temp.fails(format($$select public.nw_asset_trade(null, %L, 1::smallint, 1, 1)$$, pg_temp.reg('T03')), 'price_changed');
select public.nw_asset_trade(null, pg_temp.reg('T03'), 1::smallint, 2, 100000);
select pg_temp.check(pg_temp.cash('T03') = 100000, 'two units of gold at 100000');

-- ----- Time: income at minute 10, then time up -----

select pg_temp.at_second(601);
select public.nw_booth_catalog('region');
select pg_temp.check((select income_paid from public.nw_rounds where number = 1) = 1, 'income boundary paid once');
select pg_temp.check(pg_temp.cash('T01') = 45000 + 3 * 5000, 'income: 5% of three small regions');
select pg_temp.check((select count(*) from public.nw_price_ticks where round = 1 and asset_id = 1) = 121, 'a price tick every 5 seconds');

select pg_temp.at_second(2401);
select pg_temp.fails(format($$select public.nw_region_buy(null, %L, 150::smallint)$$, pg_temp.reg('T03')), 'time_up');
-- A refused action rolls back its own catch-up; the next poll keeps it.
select public.nw_booth_catalog('region');
select pg_temp.check((select status from public.nw_rounds where number = 1) = 'time_up', 'round is time up');
select pg_temp.check((select income_paid from public.nw_rounds where number = 1) = 4, 'every income boundary up to minute 40 paid');

-- ----- Conversion -----

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select public.nw_convert_round();
select pg_temp.check(not exists (select 1 from public.nw_regions where owner_id is not null), 'regions are empty after conversion');
select pg_temp.check(not exists (select 1 from public.nw_holdings) and not exists (select 1 from public.nw_inventory), 'investments and items converted');
select pg_temp.check(pg_temp.cash('T01') = 45000 + 4 * 15000 + 300000, 'T01: money + 4 incomes + regions at full value');
select pg_temp.check((select shield from public.nw_teams where code = 'T02') = 0, 'shields are lost');

-- ----- Reset -----

select public.nw_reset_game('RESET');
select pg_temp.check((select bool_and(cash = 300000) from public.nw_teams), 'reset gives back the starting money');
select pg_temp.check((select bool_and(status = 'pending') from public.nw_rounds), 'reset returns every round to pending');
select public.nw_schedule_event(4::smallint, 'system_attack', 10, '{"damage": 5}', false, '');
select public.nw_cancel_event((select max(id) from public.nw_events));
select public.nw_reset_game('RESET');
select pg_temp.check((select status = 'cancelled' from public.nw_events order by id desc limit 1), 'a cancelled event stays cancelled after a reset');

-- ----- Settings -----

select public.nw_save_settings('{"start_cash": 500000}');
select pg_temp.check((select bool_and(cash = 500000) from public.nw_teams), 'before the game, teams follow a new starting money');
select public.nw_save_settings('{"start_cash": 300000}');
insert into public.nw_news (round, title, body) values (4, 'Berita', 'Isi');
select pg_temp.fails($$select public.nw_save_settings('{"round_count": 3}')$$, 'round_has_content');
delete from public.nw_news where round = 4;
select public.nw_save_settings('{"round_count": 3}');
select public.nw_save_settings('{"round_count": 4}');
select public.nw_update_round(3::smallint, 30, 2);
select public.nw_update_round(3::smallint, p_multiplier => 3);
select public.nw_update_round(3::smallint, p_duration_min => 30);
select pg_temp.check((select duration_sec = 1800 and value_multiplier = 3 from public.nw_rounds where number = 3), 'a round keeps the part that is not given');
select public.nw_save_settings('{"team_max_hp": 200}');
select pg_temp.check((select duration_sec from public.nw_rounds where number = 3) = 1800, 'saving a setting keeps a round''s own length');
select public.nw_schedule_event(4::smallint, 'system_attack', 1500, '{"damage": 5}', false, '');
select pg_temp.fails($$select public.nw_update_round(4::smallint, 20, 2)$$, 'events_after_end');
select pg_temp.fails($$select public.nw_save_settings('{"round_duration_min": 20}')$$, 'events_after_end');
select public.nw_cancel_event((select max(id) from public.nw_events));
select public.nw_save_settings('{"round_duration_min": 20}');
select pg_temp.check((select bool_and(duration_sec = 1200) from public.nw_rounds), 'a new default length reaches every pending round');
select public.nw_start_round(1::smallint);
select pg_temp.check((select bool_and(hp = 200) from public.nw_teams), 'a round starts at the current maximum HP');
select pg_temp.fails($$select public.nw_save_settings('{"income_interval_sec": 60}')$$, 'round_in_progress');
select public.nw_save_settings('{"income_interval_sec": 600, "news_price": 30000}');

-- ----- Events: a broken one never stops the game -----

select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'system_attack', 10, '{"target": "random", "count": -1, "damage": 5}', false, '')$$, 'invalid_event');
select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'system_attack', 10, '{"target": "random", "damage": 5}', false, '')$$, 'invalid_event');
select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'system_attack', 10, '{"target": "teams", "damage": 5}', false, '')$$, 'invalid_event');
select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'system_attack', 1200, '{"damage": 5}', false, '')$$, 'event_after_end');
select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'system_attack', -1, '{"damage": 5}', false, '')$$, 'invalid_event');
select pg_temp.fails(format($$select public.nw_adjust_items(null, %L, 1::smallint, null, 'test')$$, pg_temp.reg('T01')), 'invalid_input');
select public.nw_schedule_event(1::smallint, 'cash_adjust', 10, '{"target": "teams", "registration_ids": ["not-an-id"], "amount": 5, "reason": "test"}', false, '');
select public.nw_schedule_event(1::smallint, 'system_attack', 11, '{"target": "random", "count": 2, "damage": 5}', false, '');
select public.nw_schedule_event(1::smallint, 'system_attack', 15, '{"damage": 1}', true, 'Scheduled');
select pg_temp.at_second(12);
select public.nw_run_event(gen_random_uuid(), 'system_attack', '{"damage": 1}', true, 'Manual');
select pg_temp.check(public.nw_monitor() -> 'ticker' -> 0 ->> 'text' = 'Manual', 'the big screen shows the announcement');
select pg_temp.at_second(20);
select public.nw_pause_round();
select pg_temp.check((select result ? 'error' from public.nw_events where start_sec = 10), 'the broken event is closed with its error');
select pg_temp.check((select jsonb_array_length(result -> 'teams') from public.nw_events where start_sec = 11) = 2, 'the next event still hits two teams');
select pg_temp.check(public.nw_monitor() -> 'ticker' -> 0 ->> 'text' = 'Scheduled', 'the last event to happen is shown, not the last one created');

-- ----- Disqualified team -----

update public.registrations set disqualified_at = now(), disqualification_reason = 'test' where id = '00000000-0000-4000-8000-0000000000e1';
do $$ begin
  perform public.nw_booth_team('region', 'T01');
  raise exception 'FAILED: a disqualified team was served';
exception when insufficient_privilege then null;
end $$;
-- A booth that already had the team open sends its id, not its code.
select public.nw_resume_round();
do $$ begin
  perform public.nw_item_trade(null, pg_temp.reg('T01'), (select id from public.nw_items order by id limit 1), 1);
  raise exception 'FAILED: a disqualified team bought an item';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform public.nw_attack_team(null, pg_temp.reg('T02'), pg_temp.reg('T01'), '{}');
  raise exception 'FAILED: a disqualified team was attacked';
exception when insufficient_privilege then null;
end $$;
select pg_temp.check((select count(*) from private.nw_event_targets('{"target": "random", "count": 3}')) = 2
  and pg_temp.reg('T01') not in (select private.nw_event_targets('{"target": "random", "count": 3}')), 'random events skip a disqualified team');
select pg_temp.check(jsonb_array_length(public.nw_monitor() -> 'leaderboard') = 2, 'a disqualified team leaves the leaderboard');

-- ----- One team sent twice (upper and lower case) is paid once; an expired slot is not saved -----

insert into public.nw_pos_slots (registration_id, post_id, claimed_by) values
  (pg_temp.reg('T02'), '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a1');
select set_config('test.cash', pg_temp.cash('T02')::text, true);
select public.nw_pos_save(null, '00000000-0000-4000-8000-0000000000f1',
  '{"00000000-0000-4000-8000-0000000000e2": "win", "00000000-0000-4000-8000-0000000000E2": "win"}');
select pg_temp.check(pg_temp.cash('T02') = current_setting('test.cash')::integer + 30000, 'the same team twice in one save is paid once');
insert into public.nw_pos_slots (registration_id, post_id, claimed_by, claimed_at) values
  (pg_temp.reg('T02'), '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a1', now() - interval '5 hours');
select pg_temp.fails($$select public.nw_pos_save(null, '00000000-0000-4000-8000-0000000000f1', '{"00000000-0000-4000-8000-0000000000e2": "win"}')$$, 'team_not_in_slot');

-- ----- A team disqualified while standing at a post is not paid -----

insert into public.nw_pos_slots (registration_id, post_id, claimed_by) values
  (pg_temp.reg('T01'), '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a1');
do $$
begin
  perform public.nw_pos_save(null, '00000000-0000-4000-8000-0000000000f1', '{"00000000-0000-4000-8000-0000000000e1": "win"}');
  raise exception 'FAILED: a disqualified team at a post is not paid';
exception when insufficient_privilege then
  null;
end;
$$;

-- ----- Live signals: one per transaction, only for the team concerned -----

-- This whole file is one transaction, so forget which transaction signalled last.
update public.nw_live set version = 0, changed_in = null where true;
select private.nw_notify(pg_temp.reg('T02'), 'event', '{"text": "a"}'), private.nw_notify(pg_temp.reg('T02'), 'event', '{"text": "b"}');
select pg_temp.check((select version from public.nw_live where id = pg_temp.reg('T02')::text) = 1, 'two changes in one transaction are one signal');
select pg_temp.check((select sum(version) from public.nw_live) = 1, 'other teams get no signal');
select private.nw_tick();
select pg_temp.check((select version from public.nw_live where id = 'monitor') = 1, 'the ticker signals the monitor');
select pg_temp.check((select count(*) from cron.job where jobname = 'nusantara-war') = 1, 'the ticker is on during a round');

-- ----- The ranking closes for the last 15 minutes of the last round, and opens again only by hand -----

select public.nw_reset_game('RESET');
select pg_temp.check((select count(*) from cron.job where jobname = 'nusantara-war') = 0, 'a reset stops the ticker');
select public.nw_save_settings('{"round_count": 2, "round_duration_min": 40}');
select public.nw_start_round(1::smallint);
select pg_temp.at_second(2399);
select pg_temp.check(not (public.nw_monitor() ->> 'leaderboard_closed')::boolean, 'round 1 of 2 stays open to its end');
select pg_temp.at_second(2400);
select public.nw_monitor();
select public.nw_convert_round();
select public.nw_run_event(gen_random_uuid(), 'cash_adjust', '{"target": "all", "amount": 1000, "reason": "test"}', true, 'Break');
select pg_temp.check(public.nw_monitor() -> 'ticker' -> 0 ->> 'text' = 'Break', 'an announcement between rounds is shown');
select public.nw_start_round(2::smallint);
-- now() is fixed inside one transaction, so move the start of round 2 past the event above.
update public.nw_rounds set started_at = now() + interval '1 second' where number = 2;
select public.nw_run_event(gen_random_uuid(), 'system_attack', '{"damage": 1}', true, 'Round 2');
select pg_temp.check(public.nw_monitor() -> 'ticker' -> 0 ->> 'text' = 'Round 2', 'the next round''s announcement replaces it');
select pg_temp.at_second(1499);
select pg_temp.check(jsonb_array_length(public.nw_monitor() -> 'leaderboard') > 0, 'open until 15 minutes before the end');
select pg_temp.at_second(1500);
select pg_temp.check((public.nw_monitor() ->> 'leaderboard_closed')::boolean and public.nw_monitor() -> 'leaderboard' = '[]', 'closed for the last 15 minutes, with no scores sent');
select pg_temp.at_second(2400);
select public.nw_monitor();
select public.nw_convert_round();
select pg_temp.check((public.nw_monitor() ->> 'leaderboard_closed')::boolean, 'still closed after the game');
select public.nw_set_leaderboard('open');
select pg_temp.check(jsonb_array_length(public.nw_monitor() -> 'leaderboard') > 0, 'an admin opens it for the announcement');
select pg_temp.fails($$select public.nw_set_leaderboard('x')$$, 'invalid_input');

-- ----- An item sent twice is made once -----

do $$ begin
  insert into public.nw_items (name, kind, amount, price) values ('Test item', 'attack', 1, 1);
  begin
    insert into public.nw_items (name, kind, amount, price) values (' test ITEM ', 'attack', 1, 1);
    raise exception 'the same item was made twice';
  exception when unique_violation then null;
  end;
  delete from public.nw_items where name = 'Test item';
end $$;

-- ----- A shorter game still pays out investments -----

select public.nw_reset_game('RESET');
select public.nw_save_settings('{"round_count": 3, "convert_investments_each_round": false}');
select public.nw_start_round(1::smallint);
select public.nw_asset_trade(null, pg_temp.reg('T03'), 1::smallint, 1, private.nw_trade_price(1::smallint, 1::smallint, 0));
select pg_temp.at_second(2400);
select public.nw_monitor();
select public.nw_convert_round();
select pg_temp.fails($$select public.nw_save_settings('{"round_count": 1}')$$, 'investments_not_converted');
select public.nw_save_settings('{"round_count": 2, "convert_investments_each_round": true}');

-- ----- Admin events that fail, repeat or come too late -----

select public.nw_reset_game('RESET');
select public.nw_start_round(1::smallint);
select public.nw_run_event(gen_random_uuid(), 'cash_adjust', jsonb_build_object('target', 'teams', 'registration_ids', jsonb_build_array(pg_temp.reg('T02')), 'amount', -250000, 'reason', 'test'), false, '');
select public.nw_schedule_event(1::smallint, 'cash_adjust', 60, '{"target": "all", "amount": -100000, "reason": "Tax"}', true, 'Tax', null, '00000000-0000-4000-8000-0000000000aa');
select pg_temp.check((public.nw_schedule_event(1::smallint, 'cash_adjust', 60, '{"target": "all", "amount": -100000, "reason": "Tax"}', true, 'Tax', null,
  '00000000-0000-4000-8000-0000000000aa') ->> 'replayed')::boolean, 'an event sent twice is planned once');
select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'cash_adjust', 90, '{"target": "all", "amount": -100000, "reason": "Tax"}', true, 'Tax', null,
  '00000000-0000-4000-8000-0000000000aa')$$, 'already_sent');
select pg_temp.at_second(61);
select pg_temp.check(not exists (select 1 from jsonb_array_elements(public.nw_monitor() -> 'ticker') e where e ->> 'text' = 'Tax'), 'a cut that failed is not announced');
select pg_temp.check((select result ->> 'error' = 'nw:event_team_short' and (result ->> 'detail')::jsonb ->> 'code' = 'T02' from public.nw_events order by id desc limit 1),
  'the list says which team was short');
select pg_temp.check(pg_temp.cash('T02') = 50000 and pg_temp.cash('T03') = 300000, 'a cut that failed charges nobody');
select pg_temp.fails($$select public.nw_schedule_event(1::smallint, 'system_attack', 30, '{"damage": 5}', false, '')$$, 'event_in_past');
select pg_temp.check((select version from public.nw_live where id = 'admin') > 0, 'open admin pages hear about events');
do $$ begin
  update public.registrations set status = 'rejected' where id = pg_temp.reg('T01');
  raise exception 'FAILED: a team in a started game was rejected';
exception when foreign_key_violation then null;
end $$;
do $$ begin
  delete from public.registrations where id = pg_temp.reg('T01');
  raise exception 'FAILED: a team in a started game was deleted';
exception when foreign_key_violation then null;
end $$;
update public.registrations set disqualified_at = now(), disqualification_reason = 'test' where id = pg_temp.reg('T02');
select public.nw_run_event(gen_random_uuid(), 'cash_adjust', '{"target": "all", "amount": -100000, "reason": "Tax"}', false, '');
select pg_temp.check(pg_temp.cash('T02') = 50000 and pg_temp.cash('T03') = 200000, 'all teams: without the disqualified ones');
update public.registrations set disqualified_at = null, disqualification_reason = null where id = pg_temp.reg('T02');

-- ----- A price that changes while the LO confirms; signals outside a round -----

select public.nw_region_buy(null, pg_temp.reg('T03'), (select id from public.nw_regions where size = 'small' order by id limit 1), 100000);
update public.nw_live set version = 0, changed_in = null where true;
select public.nw_run_event(gen_random_uuid(), 'region_value', '{"pct": 50, "scope": "all"}', false, '');
select pg_temp.check((select version from public.nw_live where id = pg_temp.reg('T03')::text) = 1
  and (select version from public.nw_live where id = pg_temp.reg('T01')::text) = 0, 'only owners hear about an unannounced value change');
select pg_temp.fails(format($$select public.nw_region_sell(null, %L, (select id from public.nw_regions where owner_id is not null), 100000)$$, pg_temp.reg('T03')), 'price_changed');
select pg_temp.fails(format($$select public.nw_region_sell(null, %L, (select id from public.nw_regions where owner_id is not null), 150000, 1)$$, pg_temp.reg('T03')), 'price_changed');
select public.nw_region_sell(null, pg_temp.reg('T03'), (select id from public.nw_regions where owner_id is not null), 150000, private.nw_setting('sell_pct')::integer);
select pg_temp.fails(format($$select public.nw_region_buy(null, %L, (select id from public.nw_regions where size = 'small' order by id limit 1), 100000)$$, pg_temp.reg('T03')), 'price_changed');
select pg_temp.fails(format($$select public.nw_item_trade(null, %L, (select id from public.nw_items where name = 'Attack 50'), 1, 84900)$$, pg_temp.reg('T03')), 'price_changed');
select public.nw_item_trade(null, pg_temp.reg('T03'), (select id from public.nw_items where name = 'Attack 50'), 1, 85000, 1);
select pg_temp.fails(format($$select public.nw_item_trade(null, %L, (select id from public.nw_items where name = 'Attack 50'), -1, 85000, 1)$$, pg_temp.reg('T03')), 'price_changed');
insert into public.nw_news (round, title) select (private.nw_current_round()).number, 'Test' on conflict (round) do nothing;
select pg_temp.fails(format($$select public.nw_news_buy(null, %L, 1)$$, pg_temp.reg('T03')), 'price_changed');
select public.nw_news_buy(null, pg_temp.reg('T03'), private.nw_setting('news_price')::integer);
select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 'T02');
update public.nw_pos_slots set claimed_at = now() - interval '1 day' where true;
select private.nw_tick();
select pg_temp.check(not exists (select 1 from public.nw_pos_slots), 'the ticker releases a slot nobody saved');
select public.nw_pause_round();
update public.nw_live set version = 0, changed_in = null where true;
select public.nw_adjust_items(null, pg_temp.reg('T01'), (select id from public.nw_items where name = 'Attack 50'), 1, 'test');
select pg_temp.check((select version from public.nw_live where id = 'monitor') = 1, 'the big screens hear about changes while no round runs');
update public.nw_live set version = 0, changed_in = null where true;
select public.nw_save_settings('{"news_price": 30000}');
select pg_temp.check((select version from public.nw_live where id = 'game') = 1, 'an open booth hears about a new news price');
update public.nw_live set version = 0, changed_in = null where true;
update public.registrations set disqualification_reason = 'test' where id = pg_temp.reg('T02');
select pg_temp.check((select count(*) from public.nw_live where version = 1 and id in ('monitor', pg_temp.reg('T02')::text)) = 2,
  'a disqualification reaches the big screens and the team');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c2');
select pg_temp.check((public.nw_my_team() ->> 'disqualified')::boolean, 'the phone says the team is disqualified');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
update public.registrations set disqualified_at = null, disqualification_reason = null where id = pg_temp.reg('T02');
select public.nw_resume_round();

-- ----- A post switched off, a booth closed, a pause -----

select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 'T02');
update public.rally_posts set is_active = false where id = '00000000-0000-4000-8000-0000000000f1';
select pg_temp.fails($$select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 'T03')$$, 'post_inactive');
select pg_temp.check(jsonb_array_length(public.nw_pos_state('00000000-0000-4000-8000-0000000000f1') -> 'slots') = 1, 'the post still shows its team');
select public.nw_pos_release('00000000-0000-4000-8000-0000000000f1', pg_temp.reg('T02'));
select pg_temp.check(not exists (select 1 from public.nw_pos_slots), 'a team can leave a post that was switched off');
update public.rally_posts set is_active = true where id = '00000000-0000-4000-8000-0000000000f1';
update public.nw_live set version = 0, changed_in = null where true;
select private.nw_tick();
select pg_temp.check((select version from public.nw_live where id = 'admin') = 0, 'the ticker alone does not signal the admin pages');
select public.nw_set_booth('item', 1::smallint, false);
select pg_temp.check((select version from public.nw_live where id = 'game') = 1, 'booth screens hear that a booth closed');
select public.nw_set_booth('item', 1::smallint, true);
select public.nw_pos_claim('00000000-0000-4000-8000-0000000000f1', 'T02');
select public.nw_pause_round();
update public.nw_pos_slots set claimed_at = now() - interval '20 minutes' where true;
update public.nw_actions set created_at = now() - interval '20 minutes' where type = 'round.pause';
select private.nw_tick();
select pg_temp.check(jsonb_array_length(public.nw_pos_state('00000000-0000-4000-8000-0000000000f1') -> 'slots') = 1, 'the ticker keeps a slot during a pause');
select public.nw_resume_round();
select pg_temp.check(jsonb_array_length(public.nw_pos_state('00000000-0000-4000-8000-0000000000f1') -> 'slots') = 1, 'a pause doesn''t cost a team its slot');

-- ----- What a participant may see -----

select pg_temp.act_as('00000000-0000-4000-8000-0000000000c2');
select pg_temp.check((public.nw_status() ->> 'playing')::boolean, 'a member plays');
select pg_temp.check(jsonb_array_length(public.nw_world() -> 'regions') = 150 and not (public.nw_world() -> 'regions' -> 0) ?| array['hp', 'shield'],
  'teams see 150 regions without HP or shield');
select pg_temp.check((select count(*) from jsonb_array_elements(public.nw_my_team() -> 'notifications') n where n ->> 'kind' = 'round_started') > 0,
  'teams are told that a round started');
do $$ begin
  perform public.nw_set_leaderboard('open');
  raise exception 'FAILED: a participant changed the leaderboard';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform public.nw_monitor();
  raise exception 'FAILED: a participant read the monitor';
exception when insufficient_privilege then null;
end $$;
set local role authenticated;
select pg_temp.check((select count(*) from public.nw_live) = 3, 'a participant gets the shared signals and its own team''s');
select pg_temp.check(not exists (select 1 from public.rally_posts), 'a participant doesn''t read the posts');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');

-- ----- Rights: this game's private functions are closed, everyone else's stay as they were -----

select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname like 'nw\_%' and has_function_privilege('authenticated', p.oid, 'execute')
), 'users cannot call the game''s private functions');
select pg_temp.check(has_function_privilege('authenticated', 'private.assert_team_quota(uuid, uuid)', 'execute'),
  'accepting a rejected team still works: the quota check runs as the signed-in user');

-- ----- Before the game starts, a rejected team leaves it -----

select public.nw_reset_game('RESET');
update public.registrations set status = 'rejected', rejection_reason = 'test' where id = '00000000-0000-4000-8000-0000000000e2';
select pg_temp.check(not exists (select 1 from public.nw_teams where registration_id = '00000000-0000-4000-8000-0000000000e2'),
  'a team rejected before the game starts is not in the game');

select 'nusantara-war: all checks passed' as result;
rollback;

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

select 'nusantara-war: all checks passed' as result;
rollback;

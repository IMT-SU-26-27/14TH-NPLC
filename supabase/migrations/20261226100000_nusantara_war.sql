-- Nusantara War: Economic Conquest, the economy game of Rally Games (rules v3, 17 Dec 2026, Divisi Event Kat 2).
-- Ported from the Laravel mockup by Event (app/Game). Every number the rules mark [belum final] lives in
-- nw_game.settings, so the committee changes it in Admin -> Pengaturan without a code change.
--
-- How it works
--   * One game (row id 1), played by the accepted teams of the Rally competition.
--   * Every action is one RPC that locks the game row first, so actions run one at a time in the order they reach
--     the server, and each reads the latest state. A repeated idempotency key returns the first answer instead of
--     running twice (double clicks, dropped connections).
--   * Time-based work (price ticks, scheduled events, passive income, time up) is caught up inside that lock before
--     every action and by the polling screens, so no background job is needed.
--   * Money, items and investment units change only through private.nw_ledger, which writes the ledger row.
--   * Participants, booths and the monitor read through security definer RPCs, so another team's HP and shield
--     never leave the database. Admins read the tables directly.
-- Not built yet (rules still open, see docs/nusantara-war-plan.md): mandatory posts and their capacity.

-- The first economy draft (20 Nov) was never used by the app; v3 replaces it.
drop table if exists public.rally_eco_ledger, public.rally_eco_event_runs, public.rally_eco_holdings,
  public.rally_eco_inventory, public.rally_eco_events, public.rally_eco_assets, public.rally_eco_lands,
  public.rally_eco_items, public.rally_eco_settings cascade;
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname like 'rally\_eco\_%'
  loop
    execute 'drop function ' || f.sig;
  end loop;
end;
$$;
drop type if exists public.rally_eco_item_kind, public.rally_eco_entry_kind, public.rally_eco_effect;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
end;
$$;

create type public.nw_round_status as enum ('pending', 'running', 'paused', 'time_up', 'converted');
create type public.nw_region_size as enum ('small', 'medium', 'large');
create type public.nw_item_kind as enum ('attack', 'shield', 'heal');
create type public.nw_booth as enum ('region', 'item', 'investment', 'news', 'attack', 'defense');
create type public.nw_pos_outcome as enum ('win', 'lose', 'surrender');
create type public.nw_drop_status as enum ('none', 'received', 'forfeited');
create type public.nw_event_type as enum ('investment', 'region_value', 'system_attack', 'cash_adjust');
create type public.nw_event_status as enum ('scheduled', 'running', 'done', 'stopped', 'cancelled');
create type public.nw_correction_status as enum ('pending', 'applied', 'rejected');
create type public.nw_ledger_kind as enum (
  'start_cash', 'pos_reward', 'item_drop', 'item_drop_forfeited', 'item_buy', 'item_sell', 'item_use',
  'item_adjust', 'region_buy', 'region_sell', 'region_income', 'region_captured', 'region_lost', 'region_attacked',
  'team_attacked', 'ko_loss', 'shield_added', 'healed', 'asset_buy', 'asset_sell', 'news_buy', 'adjustment',
  'convert_region', 'convert_asset', 'convert_item'
);

-- ----- Game, settings and rounds -----

create table public.nw_game (
  id smallint primary key default 1 check (id = 1),
  competition_id uuid references public.competitions (id) on delete set null,
  settings jsonb not null,
  current_round smallint,
  version bigint not null default 0, -- bumped by every action, so screens can tell something changed
  -- auto: the monitor's leaderboard closes for the last freeze_min minutes of the last round and stays closed.
  leaderboard_mode text not null default 'auto' check (leaderboard_mode in ('auto', 'open', 'closed')),
  settled_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.nw_game (competition_id, settings)
select
  (select id from public.competitions where type = 'logic' order by created_at limit 1),
  jsonb_build_object(
    'start_cash', 300000, 'round_count', 4, 'round_duration_min', 40, 'leaderboard_metric', 'cash',
    'team_max_hp', 100, 'team_ko_cash_loss_pct', 45,
    'region_value_small', 100000, 'region_value_medium', 200000, 'region_value_large', 400000,
    'region_hp_small', 50, 'region_hp_medium', 100, 'region_hp_large', 200,
    'region_protection_min', 0, 'attack_region_min_owned', 2, 'income_interval_sec', 600, 'income_pct', 5,
    'inventory_base', 10, 'inventory_bonus_small', 5, 'inventory_bonus_medium', 10, 'inventory_bonus_large', 20,
    'sell_pct', 80, 'item_convert_pct', 100,
    'pos_win_reward', 30000, 'pos_lose_reward', 7500, 'pos_drop_chance', 10, 'pos_slot_timeout_min', 15,
    'price_tick_sec', 5, 'trade_price_interval_sec', 300, 'mean_reversion', 0.001,
    'price_min_pct', 30, 'price_max_pct', 300, 'news_price', 25000,
    'freeze_min', 15, 'show_attacker_name', true, 'convert_investments_each_round', true
  );

create table public.nw_rounds (
  number smallint primary key check (number between 1 and 12),
  duration_sec integer not null check (duration_sec between 60 and 14400),
  value_multiplier numeric(6, 3) not null default 1 check (value_multiplier > 0),
  status public.nw_round_status not null default 'pending',
  started_at timestamptz,
  clock_offset_sec numeric(10, 3) not null default 0, -- game seconds banked before the last start or resume
  clock_anchor timestamptz, -- when the clock last started running; null while not running
  time_up_at timestamptz,
  last_tick integer not null default -1,
  income_paid integer not null default 0, -- passive income boundaries already paid this round
  converted_at timestamptz
);

insert into public.nw_rounds (number, duration_sec) select n, 2400 from generate_series(1, 4) n;

-- ----- Master data -----

create table public.nw_regions (
  id smallint primary key,
  name text not null,
  island text not null,
  province text not null,
  size public.nw_region_size not null,
  area_km2 integer not null,
  districts text not null default '', -- the kabupaten/kota merged into this region
  value integer not null default 0 check (value >= 0),
  hp integer not null default 0 check (hp >= 0),
  shield integer not null default 0 check (shield >= 0),
  owner_id uuid, -- references nw_teams, added below
  owned_at timestamptz
);
create index nw_regions_owner_idx on public.nw_regions (owner_id);

create table public.nw_items (
  id smallint generated by default as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind public.nw_item_kind not null,
  amount integer not null check (amount > 0), -- damage, shield, or heal (HP, or % of max HP when is_percent)
  is_percent boolean not null default false check (not is_percent or kind = 'heal'),
  price integer not null check (price >= 0),
  drop_weight integer not null default 0 check (drop_weight >= 0), -- 0 = never dropped, still sold
  is_active boolean not null default true,
  sort smallint not null default 0
);

insert into public.nw_items (name, kind, amount, is_percent, price, drop_weight, sort) values
  ('Attack 10', 'attack', 10, false, 20000, 30, 1),
  ('Attack 25', 'attack', 25, false, 45000, 15, 2),
  ('Attack 50', 'attack', 50, false, 85000, 5, 3),
  ('Shield +20', 'shield', 20, false, 20000, 25, 4),
  ('Shield +50', 'shield', 50, false, 45000, 10, 5),
  ('Heal +30 HP', 'heal', 30, false, 15000, 10, 6),
  ('Heal +25% HP', 'heal', 25, true, 30000, 5, 7);

create table public.nw_assets (
  id smallint generated by default as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  base_price integer not null check (base_price > 0),
  sigma numeric(6, 4) not null check (sigma >= 0 and sigma < 1), -- random move per 5 seconds, e.g. 0.002 = 0.2%
  current_price numeric(14, 4) not null,
  sort smallint not null default 0
);

insert into public.nw_assets (name, base_price, sigma, current_price, sort) values
  ('Emas', 100000, 0.002, 100000, 1),
  ('Perak', 50000, 0.004, 50000, 2),
  ('Perunggu', 20000, 0.007, 20000, 3);

-- A booth with no row for a round is open.
create table public.nw_booth_rounds (
  booth public.nw_booth not null,
  round smallint not null references public.nw_rounds (number) on delete cascade,
  is_open boolean not null,
  primary key (booth, round)
);

create table public.nw_news (
  round smallint primary key references public.nw_rounds (number) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  page_ids text[] not null default '{}', -- Cloudinary public_ids of the designed pages, in order
  body text not null default '' check (char_length(body) <= 4000),
  updated_at timestamptz not null default now()
);

-- Posts are the Rally posts. Empty rewards use the general settings.
alter table public.rally_posts
  add column nw_win_reward integer check (nw_win_reward >= 0),
  add column nw_lose_reward integer check (nw_lose_reward >= 0),
  add column nw_drop_chance numeric(5, 2) check (nw_drop_chance between 0 and 100),
  add column nw_explanation text not null default '' check (char_length(nw_explanation) <= 2000);

-- ----- Teams and their state -----

create table public.nw_teams (
  registration_id uuid primary key references public.registrations (id) on delete cascade,
  code text not null unique check (code ~ '^T[0-9]{2,3}$'),
  cash integer not null default 0 check (cash >= 0),
  hp integer not null check (hp >= 0),
  shield integer not null default 0 check (shield >= 0),
  created_at timestamptz not null default now()
);

alter table public.nw_regions
  add constraint nw_regions_owner_fkey foreign key (owner_id) references public.nw_teams (registration_id) on delete set null;

create table public.nw_inventory (
  registration_id uuid not null references public.nw_teams (registration_id) on delete cascade,
  item_id smallint not null references public.nw_items (id) on delete restrict,
  qty integer not null check (qty > 0),
  primary key (registration_id, item_id)
);
create index nw_inventory_item_idx on public.nw_inventory (item_id);

create table public.nw_holdings (
  registration_id uuid not null references public.nw_teams (registration_id) on delete cascade,
  asset_id smallint not null references public.nw_assets (id) on delete restrict,
  units integer not null check (units > 0),
  primary key (registration_id, asset_id)
);
create index nw_holdings_asset_idx on public.nw_holdings (asset_id);

create table public.nw_news_purchases (
  registration_id uuid not null references public.nw_teams (registration_id) on delete cascade,
  round smallint not null references public.nw_rounds (number) on delete cascade,
  price integer not null,
  created_at timestamptz not null default now(),
  primary key (registration_id, round)
);
create index nw_news_purchases_round_idx on public.nw_news_purchases (round);

-- ----- Market and events -----

create table public.nw_price_ticks (
  round smallint not null references public.nw_rounds (number) on delete cascade,
  asset_id smallint not null references public.nw_assets (id) on delete cascade,
  tick integer not null,
  t_sec integer not null,
  price numeric(14, 4) not null,
  primary key (round, asset_id, tick)
);
create index nw_price_ticks_asset_idx on public.nw_price_ticks (asset_id);

create table public.nw_events (
  id bigint generated always as identity primary key,
  round smallint references public.nw_rounds (number) on delete cascade,
  type public.nw_event_type not null,
  source text not null check (source in ('scheduled', 'custom')),
  start_sec integer not null default 0 check (start_sec >= 0), -- game seconds into the round
  duration_sec integer check (duration_sec > 0), -- investment events only
  payload jsonb not null,
  status public.nw_event_status not null default 'scheduled',
  stopped_at_sec numeric(10, 3),
  announce boolean not null default false, -- shown on the monitor ticker once it happens
  announcement text not null default '' check (char_length(announcement) <= 200),
  result jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index nw_events_round_idx on public.nw_events (round, status, start_sec);
create index nw_events_created_by_idx on public.nw_events (created_by);

-- ----- Posts -----

-- A team in a post's slot, until the result is saved or it is released. One post at a time per team.
create table public.nw_pos_slots (
  registration_id uuid primary key references public.nw_teams (registration_id) on delete cascade,
  post_id uuid not null references public.rally_posts (id) on delete cascade,
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz not null default now()
);
create index nw_pos_slots_post_idx on public.nw_pos_slots (post_id);
create index nw_pos_slots_claimed_by_idx on public.nw_pos_slots (claimed_by);

create table public.nw_pos_results (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.rally_posts (id) on delete restrict,
  registration_id uuid not null references public.nw_teams (registration_id) on delete cascade,
  round smallint not null references public.nw_rounds (number) on delete cascade,
  t_sec numeric(10, 3) not null,
  outcome public.nw_pos_outcome not null,
  reward integer not null,
  drop_item_id smallint references public.nw_items (id) on delete set null,
  drop_status public.nw_drop_status not null default 'none',
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index nw_pos_results_post_idx on public.nw_pos_results (post_id, created_at desc);
create index nw_pos_results_registration_idx on public.nw_pos_results (registration_id);
create index nw_pos_results_round_idx on public.nw_pos_results (round);
create index nw_pos_results_drop_item_idx on public.nw_pos_results (drop_item_id);
create index nw_pos_results_recorded_by_idx on public.nw_pos_results (recorded_by);

-- Post staff cannot change a saved result; they ask, and an admin applies or rejects it.
create table public.nw_corrections (
  id bigint generated always as identity primary key,
  result_id bigint not null references public.nw_pos_results (id) on delete cascade,
  outcome public.nw_pos_outcome not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  status public.nw_correction_status not null default 'pending',
  requested_by uuid references public.profiles (id) on delete set null,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_note text not null default '' check (char_length(resolved_note) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index nw_corrections_result_idx on public.nw_corrections (result_id);
create index nw_corrections_status_idx on public.nw_corrections (status, created_at);
create index nw_corrections_requested_by_idx on public.nw_corrections (requested_by);
create index nw_corrections_resolved_by_idx on public.nw_corrections (resolved_by);

-- ----- Audit -----

-- Every successful action, with its idempotency key and the answer it gave.
create table public.nw_actions (
  id bigint generated always as identity primary key,
  key uuid unique,
  type text not null,
  actor_id uuid references public.profiles (id) on delete set null,
  registration_id uuid references public.nw_teams (registration_id) on delete set null,
  round smallint,
  t_sec numeric(10, 3),
  request jsonb not null default '{}',
  response jsonb,
  created_at timestamptz not null default now()
);
create index nw_actions_actor_idx on public.nw_actions (actor_id);
create index nw_actions_registration_idx on public.nw_actions (registration_id);
create index nw_actions_created_idx on public.nw_actions (created_at desc);

-- Append-only, written only by private.nw_ledger.
create table public.nw_ledger (
  id bigint generated always as identity primary key,
  registration_id uuid not null references public.nw_teams (registration_id) on delete cascade,
  round smallint,
  t_sec numeric(10, 3),
  kind public.nw_ledger_kind not null,
  cash_delta integer not null default 0,
  cash_after integer not null,
  item_id smallint references public.nw_items (id) on delete set null,
  item_qty_delta integer,
  asset_id smallint references public.nw_assets (id) on delete set null,
  units_delta integer,
  region_id smallint references public.nw_regions (id) on delete set null,
  detail jsonb not null default '{}',
  actor_id uuid references public.profiles (id) on delete set null,
  action_id bigint references public.nw_actions (id) on delete set null,
  created_at timestamptz not null default now()
);
create index nw_ledger_registration_idx on public.nw_ledger (registration_id, id desc);
create index nw_ledger_created_idx on public.nw_ledger (id desc);
create index nw_ledger_item_idx on public.nw_ledger (item_id);
create index nw_ledger_asset_idx on public.nw_ledger (asset_id);
create index nw_ledger_region_idx on public.nw_ledger (region_id);
create index nw_ledger_actor_idx on public.nw_ledger (actor_id);
create index nw_ledger_action_idx on public.nw_ledger (action_id);

-- What the team's phone shows. kind + data are turned into text by the app, in the reader's language.
create table public.nw_notifications (
  id bigint generated always as identity primary key,
  registration_id uuid not null references public.nw_teams (registration_id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index nw_notifications_registration_idx on public.nw_notifications (registration_id, id desc);

-- What screens subscribe to instead of polling: a changed version means "load again". It holds no game data.
-- 'game' = the round changed (every screen), 'monitor' = the big screens, a registration id = that team's phone.
create table public.nw_live (
  id text primary key,
  registration_id uuid references public.nw_teams (registration_id) on delete cascade,
  version bigint not null default 0,
  changed_in xid8 -- the transaction that changed it last: one signal per transaction, however many rows it wrote
);
create index nw_live_registration_idx on public.nw_live (registration_id);
insert into public.nw_live (id) values ('game'), ('monitor');
alter table public.nw_live enable row level security;
revoke all on table public.nw_live from anon, authenticated;
grant select on table public.nw_live to authenticated;
grant all on table public.nw_live to service_role;
create policy "nw_live: own team, or shared" on public.nw_live for select to authenticated
  using (registration_id is null or private.is_team_member(registration_id) or (select private.is_admin()));
alter publication supabase_realtime add table public.nw_live;

-- ----- Access: admins read everything; everyone else goes through the RPCs below -----

do $$
declare
  t text;
begin
  foreach t in array array[
    'nw_game', 'nw_rounds', 'nw_regions', 'nw_items', 'nw_assets', 'nw_booth_rounds', 'nw_news', 'nw_teams',
    'nw_inventory', 'nw_holdings', 'nw_news_purchases', 'nw_price_ticks', 'nw_events', 'nw_pos_slots',
    'nw_pos_results', 'nw_corrections', 'nw_actions', 'nw_ledger', 'nw_notifications'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
    execute format('create policy "%s: admin read" on public.%I for select to authenticated using ((select private.is_admin()))', t, t);
  end loop;
end;
$$;

-- Master data is edited directly by admins. Game state changes only through the functions.
grant insert, update, delete on table public.nw_items, public.nw_assets, public.nw_news to authenticated;
create policy "nw_items: admin write" on public.nw_items for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "nw_assets: admin write" on public.nw_assets for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "nw_news: admin write" on public.nw_news for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ----- Helpers -----

-- A rule broke: the app maps 'nw:<code>' to a message, and the detail JSON to its parameters.
create or replace function private.nw_fail(p_code text, p_detail jsonb default '{}')
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception using message = 'nw:' || p_code, detail = coalesce(p_detail, '{}')::text, errcode = 'P0001';
end;
$$;

create or replace function private.nw_setting(p_key text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select (settings ->> p_key)::numeric from public.nw_game where id = 1;
$$;

create or replace function private.nw_flag(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((settings ->> p_key)::boolean, false) from public.nw_game where id = 1;
$$;

create or replace function private.nw_size_setting(p_prefix text, p_size public.nw_region_size)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select private.nw_setting(p_prefix || '_' || p_size::text)::integer;
$$;

create or replace function private.nw_assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.nw_assert_staff()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_rally_staff() then
    raise exception 'Only the committee can do this' using errcode = '42501';
  end if;
end;
$$;

-- Game seconds since the round started, without paused time. p_at is when the request reached the server, so a
-- request that arrived before time up is still judged at its own moment after the round flips to time_up.
create or replace function private.nw_elapsed(r public.nw_rounds, p_at timestamptz)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case r.status
    when 'pending' then 0
    when 'running' then r.clock_offset_sec + greatest(0, extract(epoch from p_at - r.clock_anchor))
    when 'time_up' then
      case when r.time_up_at is null or p_at >= r.time_up_at then r.duration_sec::numeric
      else r.duration_sec - extract(epoch from r.time_up_at - p_at) end
    else r.clock_offset_sec
  end;
$$;

create or replace function private.nw_current_round()
returns public.nw_rounds
language sql
stable
security definer
set search_path = ''
as $$
  select r.* from public.nw_rounds r join public.nw_game g on g.current_round = r.number where g.id = 1;
$$;

-- The team row, locked. p_registration_id must belong to the game.
create or replace function private.nw_team(p_registration_id uuid)
returns public.nw_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nw_teams;
begin
  select * into v_team from public.nw_teams where registration_id = p_registration_id for update;
  if not found then
    perform private.nw_fail('team_not_found');
  end if;
  return v_team;
end;
$$;

-- What a QR (nplc-rally:<token>) or a typed code (T01, or the referral code) points to. A disqualified team is
-- refused here, and in nw_begin when a booth still has the team open.
create or replace function private.nw_find_team(p_code text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_id uuid;
begin
  if v_code ~ '^NPLC-RALLY:[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$' then
    select t.registration_id into v_id from public.nw_teams t
    join public.registrations r on r.id = t.registration_id
    where r.rally_qr_token = lower(substr(v_code, 12))::uuid;
  else
    select t.registration_id into v_id from public.nw_teams t
    join public.registrations r on r.id = t.registration_id
    where t.code = v_code or r.referral_code = v_code
    limit 1;
  end if;
  if v_id is null then
    perform private.nw_fail('team_not_found');
  end if;
  if private.is_disqualified(v_id) then
    raise exception 'This team has been disqualified' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

create or replace function private.nw_team_label(p_registration_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('code', t.code, 'name', r.team_name)
  from public.nw_teams t join public.registrations r on r.id = t.registration_id
  where t.registration_id = p_registration_id;
$$;

create or replace function private.nw_capacity(p_registration_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select private.nw_setting('inventory_base')::integer
    + coalesce((select sum(private.nw_size_setting('inventory_bonus', g.size))
                from public.nw_regions g where g.owner_id = p_registration_id), 0)::integer;
$$;

create or replace function private.nw_items_used(p_registration_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(qty), 0)::integer from public.nw_inventory where registration_id = p_registration_id;
$$;

create or replace function private.nw_notify(p_registration_id uuid, p_kind text, p_data jsonb default '{}')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.nw_notifications (registration_id, kind, data) values (p_registration_id, p_kind, p_data);
$$;

create or replace function private.nw_notify_all(p_kind text, p_data jsonb default '{}')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.nw_notifications (registration_id, kind, data) select registration_id, p_kind, p_data from public.nw_teams;
$$;

create or replace function private.nw_touch(p_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.nw_live set version = version + 1, changed_in = pg_current_xact_id()
  where id = p_id and changed_in is distinct from pg_current_xact_id();
$$;

-- A team's phone loads again after anything that touches the team: money, items, HP and shield all write the ledger.
create or replace function private.nw_touch_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_touch(coalesce(new.registration_id, old.registration_id)::text);
  return null;
end;
$$;
create trigger nw_ledger_touch after insert on public.nw_ledger for each row execute function private.nw_touch_team();
create trigger nw_notifications_touch after insert on public.nw_notifications for each row execute function private.nw_touch_team();
create trigger nw_pos_slots_touch after insert or delete on public.nw_pos_slots for each row execute function private.nw_touch_team();

create or replace function private.nw_teams_add_live()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nw_live (id, registration_id) values (new.registration_id::text, new.registration_id);
  return null;
end;
$$;
create trigger nw_teams_add_live after insert on public.nw_teams for each row execute function private.nw_teams_add_live();

create or replace function private.nw_touch_game()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_touch('game');
  return null;
end;
$$;
create trigger nw_rounds_touch after update of status on public.nw_rounds for each row
  when (old.status is distinct from new.status) execute function private.nw_touch_game();

-- The only way money, items and investment units change. Refuses to take any of them below zero.
create or replace function private.nw_ledger(
  p_registration_id uuid,
  p_kind public.nw_ledger_kind,
  p_cash integer default 0,
  p_item_id smallint default null,
  p_item_qty integer default 0,
  p_asset_id smallint default null,
  p_units integer default 0,
  p_region_id smallint default null,
  p_detail jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cash integer;
  v_have integer;
begin
  select cash into v_cash from public.nw_teams where registration_id = p_registration_id for update;
  if p_cash <> 0 then
    if v_cash + p_cash < 0 then
      perform private.nw_fail('insufficient_cash', jsonb_build_object('need', -p_cash, 'cash', v_cash));
    end if;
    v_cash := v_cash + p_cash;
    update public.nw_teams set cash = v_cash where registration_id = p_registration_id;
  end if;

  if p_item_id is not null and p_item_qty <> 0 then
    select coalesce((select qty from public.nw_inventory where registration_id = p_registration_id and item_id = p_item_id for update), 0)
    into v_have;
    if v_have + p_item_qty < 0 then
      perform private.nw_fail('item_not_enough', jsonb_build_object('have', v_have));
    elsif v_have + p_item_qty = 0 then
      delete from public.nw_inventory where registration_id = p_registration_id and item_id = p_item_id;
    else
      insert into public.nw_inventory (registration_id, item_id, qty) values (p_registration_id, p_item_id, v_have + p_item_qty)
      on conflict (registration_id, item_id) do update set qty = excluded.qty;
    end if;
  end if;

  if p_asset_id is not null and p_units <> 0 then
    select coalesce((select units from public.nw_holdings where registration_id = p_registration_id and asset_id = p_asset_id for update), 0)
    into v_have;
    if v_have + p_units < 0 then
      perform private.nw_fail('units_not_enough', jsonb_build_object('have', v_have));
    elsif v_have + p_units = 0 then
      delete from public.nw_holdings where registration_id = p_registration_id and asset_id = p_asset_id;
    else
      insert into public.nw_holdings (registration_id, asset_id, units) values (p_registration_id, p_asset_id, v_have + p_units)
      on conflict (registration_id, asset_id) do update set units = excluded.units;
    end if;
  end if;

  insert into public.nw_ledger (
    registration_id, round, t_sec, kind, cash_delta, cash_after, item_id, item_qty_delta, asset_id, units_delta,
    region_id, detail, actor_id, action_id
  ) values (
    p_registration_id,
    nullif(current_setting('nw.round', true), '')::smallint,
    nullif(current_setting('nw.t', true), '')::numeric,
    p_kind, p_cash, v_cash, p_item_id, case when p_item_id is not null then p_item_qty end,
    p_asset_id, case when p_asset_id is not null then p_units end, p_region_id, coalesce(p_detail, '{}'),
    -- Work caught up by the clock (income, scheduled events) has no actor.
    case when nullif(current_setting('nw.action', true), '') is not null then (select auth.uid()) end,
    nullif(current_setting('nw.action', true), '')::bigint
  );
end;
$$;

-- ----- Market -----

-- Live prices: new = price x (1 + event drift + pull back to base + random). sigma and the pull back are given
-- per 5 seconds and scaled when ticks are closer together.
create or replace function private.nw_generate_ticks(p_round smallint, p_t numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
  v_tick integer := greatest(1, private.nw_setting('price_tick_sec')::integer);
  v_scale numeric := greatest(1, private.nw_setting('price_tick_sec')::integer) / 5.0;
  v_reversion numeric := private.nw_setting('mean_reversion') * v_scale;
  v_min numeric := private.nw_setting('price_min_pct') / 100;
  v_max numeric := private.nw_setting('price_max_pct') / 100;
  v_target integer;
  v_price numeric;
  v_drift numeric;
  a public.nw_assets;
  i integer;
begin
  select * into r from public.nw_rounds where number = p_round;
  v_target := floor(least(p_t, r.duration_sec) / v_tick);
  if v_target <= r.last_tick then
    return;
  end if;

  for a in select * from public.nw_assets order by id loop
    select price into v_price from public.nw_price_ticks where round = p_round and asset_id = a.id and tick = r.last_tick;
    v_price := coalesce(v_price, a.current_price);
    for i in r.last_tick + 1 .. v_target loop
      select coalesce(sum(ln(1 + (e.payload ->> 'target_pct')::numeric / 100) / greatest(1, e.duration_sec::numeric / v_tick)), 0)
      into v_drift
      from public.nw_events e
      where e.round = p_round and e.type = 'investment' and e.status <> 'cancelled'
        and (e.payload ->> 'asset_id')::smallint = a.id
        and e.start_sec <= (i - 1) * v_tick
        and (i - 1) * v_tick < coalesce(e.stopped_at_sec, e.start_sec + e.duration_sec);
      v_price := v_price * (1 + v_drift + v_reversion * (a.base_price - v_price) / v_price + (random() * 2 - 1) * a.sigma * sqrt(v_scale));
      v_price := round(greatest(a.base_price * v_min, least(a.base_price * v_max, v_price)), 4);
      insert into public.nw_price_ticks (round, asset_id, tick, t_sec, price) values (p_round, a.id, i, i * v_tick, v_price);
    end loop;
    update public.nw_assets set current_price = v_price where id = a.id;
  end loop;

  update public.nw_rounds set last_tick = v_target where number = p_round;
end;
$$;

-- The price booths use: the live price at the last trade boundary (every 5 minutes), rounded to Rp100.
create or replace function private.nw_trade_price(p_round smallint, p_asset_id smallint, p_t numeric)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tick integer := greatest(1, private.nw_setting('price_tick_sec')::integer);
  v_interval integer := greatest(v_tick, private.nw_setting('trade_price_interval_sec')::integer);
  v_duration integer := (select duration_sec from public.nw_rounds where number = p_round);
  v_boundary numeric;
  v_price numeric;
begin
  v_boundary := floor(least(p_t, v_duration) / v_interval) * v_interval;
  select price into v_price from public.nw_price_ticks
  where round = p_round and asset_id = p_asset_id and tick <= floor(v_boundary / v_tick)
  order by tick desc limit 1;
  return (round(coalesce(v_price, (select current_price from public.nw_assets where id = p_asset_id)) / 100) * 100)::integer;
end;
$$;

-- ----- Combat -----

-- Damage takes the shield first, then HP. At 0 HP the team is KO: it loses a share of its money (never below 0)
-- and its HP refills. Investments and regions are safe.
create or replace function private.nw_hit_team(p_registration_id uuid, p_damage integer, p_attacker_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nw_teams := private.nw_team(p_registration_id);
  v_absorbed integer := least(v_team.shield, p_damage);
  v_hp integer := greatest(0, v_team.hp - (p_damage - v_absorbed));
  v_ko boolean := v_hp = 0;
  v_lost integer := 0;
  v_by jsonb := case
    when p_attacker_id is null then jsonb_build_object('system', true)
    when private.nw_flag('show_attacker_name') then private.nw_team_label(p_attacker_id)
    else '{}'::jsonb
  end;
begin
  update public.nw_teams
  set shield = v_team.shield - v_absorbed,
      hp = case when v_ko then private.nw_setting('team_max_hp')::integer else v_hp end
  where registration_id = p_registration_id;

  perform private.nw_ledger(p_registration_id, 'team_attacked', p_detail => jsonb_build_object(
    'attacker_id', p_attacker_id, 'damage', p_damage, 'ko', v_ko,
    'before', jsonb_build_object('shield', v_team.shield, 'hp', v_team.hp),
    'after', jsonb_build_object('shield', v_team.shield - v_absorbed, 'hp', v_hp)));

  if v_ko then
    v_lost := floor(v_team.cash * private.nw_setting('team_ko_cash_loss_pct') / 100);
    if v_lost > 0 then
      perform private.nw_ledger(p_registration_id, 'ko_loss', -v_lost, p_detail => jsonb_build_object('attacker_id', p_attacker_id));
    end if;
    perform private.nw_notify(p_registration_id, 'team_ko', jsonb_build_object('by', v_by, 'cash_lost', v_lost));
  else
    perform private.nw_notify(p_registration_id, 'team_attacked', jsonb_build_object('by', v_by));
  end if;

  return jsonb_build_object('ko', v_ko, 'cash_lost', v_lost);
end;
$$;

-- Checks every item first, then uses them, so a refused action never eats items. p_items is {"item_id": qty}.
-- Returns the total amount (damage or shield).
create or replace function private.nw_consume(p_registration_id uuid, p_items jsonb, p_kind public.nw_item_kind)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  v_entry record;
  v_item public.nw_items;
  v_have integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'object'
     or not exists (select 1 from jsonb_each_text(p_items) e where e.value ~ '^[0-9]+$' and e.value::integer > 0) then
    perform private.nw_fail('no_items');
  end if;

  for v_entry in select e.key::smallint as item_id, e.value::integer as qty from jsonb_each_text(p_items) e where e.value::integer > 0 loop
    select * into v_item from public.nw_items where id = v_entry.item_id;
    if not found or v_item.kind <> p_kind then
      perform private.nw_fail('wrong_item');
    end if;
    v_have := coalesce((select qty from public.nw_inventory where registration_id = p_registration_id and item_id = v_item.id), 0);
    if v_have < v_entry.qty then
      perform private.nw_fail('item_not_enough', jsonb_build_object('item', v_item.name, 'have', v_have));
    end if;
  end loop;

  for v_entry in select e.key::smallint as item_id, e.value::integer as qty from jsonb_each_text(p_items) e where e.value::integer > 0 loop
    select * into v_item from public.nw_items where id = v_entry.item_id;
    perform private.nw_ledger(p_registration_id, 'item_use', p_item_id => v_item.id, p_item_qty => -v_entry.qty);
    v_total := v_total + v_item.amount * v_entry.qty;
  end loop;
  return v_total;
end;
$$;

-- ----- Events -----

-- Event targets: all teams, N random teams, or the listed teams.
create or replace function private.nw_event_targets(p_payload jsonb)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  case coalesce(p_payload ->> 'target', 'all')
    when 'teams' then
      return query select t.registration_id from public.nw_teams t
      where t.registration_id in (select (jsonb_array_elements_text(p_payload -> 'registration_ids'))::uuid)
      order by t.code;
    when 'random' then
      return query select t.registration_id from public.nw_teams t where not private.is_disqualified(t.registration_id)
      order by random() limit (p_payload ->> 'count')::integer;
    else
      return query select t.registration_id from public.nw_teams t order by t.code;
  end case;
end;
$$;

create or replace function private.nw_apply_event(p_event_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.nw_events;
  v_pct numeric;
  v_amount integer;
  v_count integer := 0;
  v_hits jsonb := '[]';
  v_reg uuid;
begin
  select * into e from public.nw_events where id = p_event_id for update;
  perform set_config('nw.t', e.start_sec::text, true);

  case e.type
    when 'investment' then
      update public.nw_events set status = 'running' where id = e.id;
    when 'region_value' then
      v_pct := (e.payload ->> 'pct')::numeric;
      update public.nw_regions g
      set value = greatest(0, round(g.value * (1 + v_pct / 100) / 100) * 100)
      where case e.payload ->> 'scope'
        when 'island' then g.island = e.payload ->> 'scope_value'
        when 'province' then g.province = e.payload ->> 'scope_value'
        when 'region' then g.id in (select (jsonb_array_elements_text(e.payload -> 'region_ids'))::smallint)
        else true
      end;
      get diagnostics v_count = row_count;
      update public.nw_events set status = 'done', result = jsonb_build_object('regions', v_count) where id = e.id;
    when 'system_attack' then
      for v_reg in select * from private.nw_event_targets(e.payload) loop
        v_hits := v_hits || (jsonb_build_object('registration_id', v_reg)
          || private.nw_hit_team(v_reg, (e.payload ->> 'damage')::integer, null));
      end loop;
      update public.nw_events set status = 'done', result = jsonb_build_object('teams', v_hits) where id = e.id;
    when 'cash_adjust' then
      v_amount := (e.payload ->> 'amount')::integer;
      for v_reg in select * from private.nw_event_targets(e.payload) loop
        perform private.nw_ledger(v_reg, 'adjustment', v_amount, p_detail => jsonb_build_object('reason', e.payload ->> 'reason', 'event_id', e.id));
        perform private.nw_notify(v_reg, 'adjustment', jsonb_build_object('amount', v_amount, 'reason', e.payload ->> 'reason'));
        v_count := v_count + 1;
      end loop;
      update public.nw_events set status = 'done', result = jsonb_build_object('teams', v_count) where id = e.id;
  end case;
  if e.announce and btrim(e.announcement) <> '' then
    perform private.nw_notify_all('event', jsonb_build_object('text', e.announcement));
  end if;
end;
$$;

-- A scheduled event that breaks a rule (for example a cut that would take a team below zero) is marked done with
-- the reason instead of blocking every action after it. Any error counts, not only our own rules: an error that
-- got through would come back on every settle and stop the whole game, pause and cancel included.
create or replace function private.nw_apply_event_safely(p_event_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform private.nw_apply_event(p_event_id);
  exception when others then
    update public.nw_events set status = 'done', result = jsonb_build_object('error', sqlerrm) where id = p_event_id;
  end;
end;
$$;

-- ----- Clock catch-up -----

create or replace function private.nw_pay_income(p_round smallint, p_index integer, p_t integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pct numeric := private.nw_setting('income_pct');
  v_owner record;
begin
  perform set_config('nw.t', p_t::text, true);
  for v_owner in
    select g.owner_id,
      sum(floor(g.value * v_pct / 100))::integer as total,
      count(*) as regions,
      jsonb_agg(jsonb_build_object('region_id', g.id, 'value', g.value, 'income', floor(g.value * v_pct / 100)) order by g.id) as lines
    from public.nw_regions g where g.owner_id is not null group by g.owner_id
  loop
    if v_owner.total > 0 then
      perform private.nw_ledger(v_owner.owner_id, 'region_income', v_owner.total, p_detail => jsonb_build_object('index', p_index, 'regions', v_owner.lines));
      perform private.nw_notify(v_owner.owner_id, 'income', jsonb_build_object('amount', v_owner.total, 'regions', v_owner.regions));
    end if;
  end loop;
  update public.nw_rounds set income_paid = p_index where number = p_round;
end;
$$;

-- Catches up everything that depends on time, up to now: price ticks, then scheduled events and passive income
-- in time order (income first on a tie), then time up. Must run while holding the game row lock.
create or replace function private.nw_settle()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds := private.nw_current_round();
  v_interval integer := greatest(1, private.nw_setting('income_interval_sec')::integer);
  v_t numeric;
  v_limit numeric;
  v_next integer;
  v_event public.nw_events;
begin
  if r.number is null or r.status <> 'running' then
    return;
  end if;
  perform set_config('nw.round', r.number::text, true);
  v_t := private.nw_elapsed(r, now());
  v_limit := least(v_t, r.duration_sec);

  perform private.nw_generate_ticks(r.number, v_limit);

  loop
    v_next := (r.income_paid + 1) * v_interval;
    select * into v_event from public.nw_events
    where round = r.number and status = 'scheduled' and start_sec <= v_limit
    order by start_sec, id limit 1;
    exit when v_next > v_limit and v_event.id is null;
    if v_next <= v_limit and (v_event.id is null or v_next <= v_event.start_sec) then
      perform private.nw_pay_income(r.number, r.income_paid + 1, v_next);
      r.income_paid := r.income_paid + 1;
    else
      perform private.nw_apply_event_safely(v_event.id);
    end if;
  end loop;

  update public.nw_events set status = 'done'
  where round = r.number and type = 'investment' and status = 'running'
    and coalesce(stopped_at_sec, start_sec + duration_sec) <= v_limit;

  if v_t >= r.duration_sec then
    update public.nw_rounds
    set time_up_at = clock_anchor + make_interval(secs => duration_sec - clock_offset_sec),
        clock_offset_sec = duration_sec, clock_anchor = null, status = 'time_up'
    where number = r.number;
    update public.nw_events set status = 'done' where round = r.number and type = 'investment' and status = 'running';
    perform private.nw_notify_all('round_time_up', jsonb_build_object('round', r.number));
  end if;

  update public.nw_game set settled_at = now() where id = 1;
end;
$$;

-- Run by pg_cron every 5 seconds while a round is on, so income, events, prices and time up arrive on time with no
-- screen polling. Skipped while an action holds the game: that action settles too.
create or replace function private.nw_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.nw_game where id = 1 for update skip locked;
  if found then
    perform private.nw_settle();
  end if;
  perform private.nw_touch('monitor');
end;
$$;

-- Starts or stops the ticker. Without pg_cron the game still works: every action and page load settles the clock.
create or replace function private.nw_ticker(p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if to_regclass('cron.job') is null then
    return;
  end if;
  if p_on then
    perform cron.schedule('nusantara-war', '5 seconds', 'select private.nw_tick()');
  else
    perform cron.unschedule(jobid) from cron.job where jobname = 'nusantara-war';
  end if;
end;
$$;

-- For every page load: settle at most once a second, and never wait behind an action (which settles anyway).
create or replace function private.nw_settle_if_due()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.nw_game
  where id = 1 and (settled_at is null or settled_at < now() - interval '1 second')
  for update skip locked;
  if found then
    perform private.nw_settle();
  end if;
end;
$$;

-- ----- Action frame -----

-- Starts an action: locks the game, returns the stored answer if this key already ran, settles the clock, and
-- records the action. Sets nw.round, nw.t and nw.action for the ledger.
create or replace function private.nw_begin(p_key uuid, p_type text, p_registration_id uuid, p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous public.nw_actions;
  r public.nw_rounds;
  v_t numeric;
  v_action bigint;
begin
  perform 1 from public.nw_game where id = 1 for update;
  if p_key is not null then
    select * into v_previous from public.nw_actions where key = p_key;
    if found then
      -- The form was changed after a lost connection: the first version already ran, so say that instead of "saved".
      if (v_previous.type, v_previous.actor_id, v_previous.registration_id, v_previous.request)
        is distinct from (p_type, (select auth.uid()), p_registration_id, coalesce(p_request, '{}')) then
        perform private.nw_fail('already_sent');
      end if;
      return coalesce(v_previous.response, '{}'::jsonb) || jsonb_build_object('replayed', true);
    end if;
  end if;
  -- Leaving a post, corrections and item adjustments stay possible: they clean up after a disqualification.
  if p_type not in ('items.adjust', 'pos.release', 'pos.correction') and private.is_disqualified(p_registration_id) then
    raise exception 'This team has been disqualified' using errcode = '42501';
  end if;

  perform private.nw_settle();
  r := private.nw_current_round();
  v_t := case when r.number is null then null else least(private.nw_elapsed(r, now()), r.duration_sec) end;

  insert into public.nw_actions (key, type, actor_id, registration_id, round, t_sec, request)
  values (p_key, p_type, (select auth.uid()), p_registration_id, r.number, round(v_t, 3), coalesce(p_request, '{}'))
  returning id into v_action;

  perform set_config('nw.round', coalesce(r.number::text, ''), true);
  perform set_config('nw.t', coalesce(round(v_t, 3)::text, ''), true);
  perform set_config('nw.action', v_action::text, true);
  return null;
end;
$$;

create or replace function private.nw_finish(p_response jsonb default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.nw_actions set response = p_response where id = current_setting('nw.action')::bigint;
  update public.nw_game set version = version + 1, updated_at = now() where id = 1;
  return p_response;
end;
$$;

-- Post and booth deals need a running round, judged at the moment the request arrived.
create or replace function private.nw_require_playable()
returns public.nw_rounds
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds := private.nw_current_round();
begin
  if r.number is null or r.status = 'pending' then
    perform private.nw_fail('round_not_started');
  elsif r.status = 'paused' then
    perform private.nw_fail('round_paused');
  elsif r.status = 'converted' or private.nw_elapsed(r, now()) >= r.duration_sec then
    perform private.nw_fail('time_up');
  end if;
  return r;
end;
$$;

create or replace function private.nw_require_booth(p_booth public.nw_booth)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.nw_booth_rounds b join public.nw_game g on g.current_round = b.round
    where g.id = 1 and b.booth = p_booth and not b.is_open
  ) then
    perform private.nw_fail('booth_closed');
  end if;
end;
$$;

create or replace function private.nw_t()
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('nw.t', true), '')::numeric, 0);
$$;

-- ----- Views for the phone, the booths and the monitor -----

-- A team's own state. HP and shield only when p_with_health (the team's phone and the Defense booth).
create or replace function private.nw_team_view(p_registration_id uuid, p_with_health boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'registration_id', t.registration_id, 'code', t.code, 'name', r.team_name, 'cash', t.cash,
    'capacity', private.nw_capacity(t.registration_id), 'used', private.nw_items_used(t.registration_id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'kind', i.kind, 'amount', i.amount,
        'is_percent', i.is_percent, 'price', i.price, 'qty', v.qty) order by i.sort, i.id)
      from public.nw_inventory v join public.nw_items i on i.id = v.item_id where v.registration_id = t.registration_id), '[]'),
    'regions', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'province', g.province, 'size', g.size, 'value', g.value)
        || case when p_with_health then jsonb_build_object('hp', g.hp, 'shield', g.shield,
             'max_hp', private.nw_size_setting('region_hp', g.size)) else '{}'::jsonb end
        order by g.name)
      from public.nw_regions g where g.owner_id = t.registration_id), '[]'),
    'holdings', coalesce((
      select jsonb_agg(jsonb_build_object('asset_id', a.id, 'name', a.name, 'units', h.units) order by a.sort, a.id)
      from public.nw_holdings h join public.nw_assets a on a.id = h.asset_id where h.registration_id = t.registration_id), '[]')
  ) || case when p_with_health then jsonb_build_object('hp', t.hp, 'shield', t.shield,
         'max_hp', private.nw_setting('team_max_hp')::integer) else '{}'::jsonb end
  from public.nw_teams t join public.registrations r on r.id = t.registration_id
  where t.registration_id = p_registration_id;
$$;

create or replace function private.nw_clock()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds := private.nw_current_round();
begin
  if r.number is null then
    return jsonb_build_object('round', null, 'status', 'pending', 'server_now', now());
  end if;
  return jsonb_build_object(
    'round', r.number, 'round_count', (select count(*) from public.nw_rounds), 'status', r.status,
    'elapsed', round(least(private.nw_elapsed(r, now()), r.duration_sec), 3), 'duration', r.duration_sec,
    'server_now', now()
  );
end;
$$;

-- ----- RPCs: admin -----

create or replace function public.nw_save_settings(p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_duration integer;
  v_extra integer;
  v_old jsonb;
  r public.nw_rounds;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'settings.save', null, p_settings);
  if jsonb_typeof(p_settings) <> 'object' then
    perform private.nw_fail('invalid_input');
  end if;
  select settings into v_old from public.nw_game where id = 1;
  -- Paid incomes and price ticks are counted in these steps: another length mid-round would pay income again for
  -- time already paid.
  r := private.nw_current_round();
  if r.status in ('running', 'paused', 'time_up') and exists (
    select 1 from unnest(array['income_interval_sec', 'price_tick_sec', 'trade_price_interval_sec']) k
    where p_settings ? k and p_settings -> k <> v_old -> k
  ) then
    perform private.nw_fail('round_in_progress', jsonb_build_object('round', r.number));
  end if;
  update public.nw_game set settings = settings || p_settings where id = 1;

  -- Rounds follow the count and the default length, but rounds already played keep theirs.
  v_count := private.nw_setting('round_count')::integer;
  v_duration := private.nw_setting('round_duration_min')::integer * 60;
  if exists (select 1 from public.nw_rounds where number > v_count and status <> 'pending') then
    perform private.nw_fail('round_already_played');
  end if;
  if exists (select 1 from public.nw_news where round > v_count)
     or exists (select 1 from public.nw_events where round > v_count and status <> 'cancelled') then
    perform private.nw_fail('round_has_content');
  end if;
  delete from public.nw_rounds where number > v_count;
  insert into public.nw_rounds (number, duration_sec) select n, v_duration from generate_series(1, v_count) n
  on conflict (number) do nothing;
  -- Only when the default itself changed: otherwise a length set for one round would be lost with every save.
  if v_duration <> (v_old ->> 'round_duration_min')::integer * 60 then
    if exists (
      select 1 from public.nw_events e join public.nw_rounds n on n.number = e.round
      where n.status = 'pending' and e.status <> 'cancelled' and e.start_sec >= v_duration
    ) then
      perform private.nw_fail('events_after_end');
    end if;
    update public.nw_rounds set duration_sec = v_duration where status = 'pending';
  end if;
  -- Before the first round, teams already set up follow the new starting money, so nobody starts richer.
  v_extra := private.nw_setting('start_cash')::integer - (v_old ->> 'start_cash')::integer;
  if r.number is null and v_extra <> 0 then
    perform private.nw_ledger(registration_id, 'start_cash', v_extra) from public.nw_teams;
  end if;
  return private.nw_finish();
end;
$$;

create or replace function public.nw_update_round(p_number smallint, p_duration_min integer, p_multiplier numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'round.update', null,
    jsonb_build_object('round', p_number, 'duration_min', p_duration_min, 'multiplier', p_multiplier));
  if exists (
    select 1 from public.nw_events where round = p_number and status <> 'cancelled' and start_sec >= p_duration_min * 60
  ) then
    perform private.nw_fail('events_after_end', jsonb_build_object('round', p_number));
  end if;
  update public.nw_rounds set duration_sec = p_duration_min * 60, value_multiplier = p_multiplier
  where number = p_number and status = 'pending';
  if not found then
    perform private.nw_fail('round_not_pending');
  end if;
  return private.nw_finish();
end;
$$;

-- Adds every accepted team of the Rally competition that is not in the game yet, with code T01, T02, ... in
-- registration order, full HP and the starting money.
create or replace function public.nw_setup_teams()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_competition uuid := (select competition_id from public.nw_game where id = 1);
  v_next integer;
  v_reg record;
  v_added integer := 0;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'teams.setup', null, '{}');
  -- On a new database the seed adds the Rally competition after the migrations ran.
  if v_competition is null then
    update public.nw_game
    set competition_id = (select id from public.competitions where type = 'logic' order by created_at limit 1)
    where id = 1 returning competition_id into v_competition;
  end if;
  if v_competition is null then
    perform private.nw_fail('no_competition');
  end if;
  if exists (select 1 from public.nw_rounds where status <> 'pending') then
    perform private.nw_fail('game_started');
  end if;

  v_next := coalesce((select max(substr(code, 2)::integer) from public.nw_teams), 0);
  for v_reg in
    select r.id from public.registrations r
    where r.competition_id = v_competition and r.status = 'accepted' and r.disqualified_at is null
      and not exists (select 1 from public.nw_teams t where t.registration_id = r.id)
    order by r.created_at, r.id
  loop
    v_next := v_next + 1;
    insert into public.nw_teams (registration_id, code, hp)
    values (v_reg.id, 'T' || lpad(v_next::text, greatest(2, length(v_next::text)), '0'), private.nw_setting('team_max_hp')::integer);
    perform private.nw_ledger(v_reg.id, 'start_cash', private.nw_setting('start_cash')::integer);
    v_added := v_added + 1;
  end loop;
  return private.nw_finish(jsonb_build_object('added', v_added));
end;
$$;

create or replace function public.nw_start_round(p_number smallint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.nw_rounds := private.nw_current_round();
  r public.nw_rounds;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'round.start', null, jsonb_build_object('round', p_number));
  if v_current.number is not null and v_current.status <> 'converted' then
    perform private.nw_fail('round_in_progress', jsonb_build_object('round', v_current.number));
  end if;
  select * into r from public.nw_rounds where number = p_number for update;
  if not found or r.status <> 'pending' then
    perform private.nw_fail('round_not_pending');
  end if;
  if exists (select 1 from public.nw_rounds where number < p_number and status <> 'converted') then
    perform private.nw_fail('round_order');
  end if;
  if not exists (select 1 from public.nw_teams) then
    perform private.nw_fail('no_teams');
  end if;

  update public.nw_rounds
  set status = 'running', started_at = now(), clock_offset_sec = 0, clock_anchor = now(), time_up_at = null,
      last_tick = 0, income_paid = 0
  where number = p_number;

  -- The maximum may have changed since the teams were set up.
  update public.nw_teams set hp = private.nw_setting('team_max_hp')::integer, shield = 0 where true;

  -- Every region starts the round empty, at its base value times the round multiplier.
  update public.nw_regions
  set value = round(private.nw_size_setting('region_value', size) * r.value_multiplier / 100) * 100,
      hp = private.nw_size_setting('region_hp', size), shield = 0, owner_id = null, owned_at = null where true;

  -- Tick 0 is the last price of the previous round.
  insert into public.nw_price_ticks (round, asset_id, tick, t_sec, price)
  select p_number, a.id, 0, 0, a.current_price from public.nw_assets a
  on conflict (round, asset_id, tick) do update set price = excluded.price;

  update public.nw_game set current_round = p_number where id = 1;
  perform private.nw_notify_all('round_started', jsonb_build_object('round', p_number));
  perform private.nw_ticker(true);
  return private.nw_finish(jsonb_build_object('round', p_number));
end;
$$;

create or replace function public.nw_pause_round()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'round.pause', null, '{}');
  r := private.nw_current_round();
  if r.status is distinct from 'running' then
    perform private.nw_fail('round_not_running');
  end if;
  update public.nw_rounds set clock_offset_sec = round(private.nw_elapsed(r, now()), 3), clock_anchor = null, status = 'paused'
  where number = r.number;
  return private.nw_finish(jsonb_build_object('round', r.number));
end;
$$;

create or replace function public.nw_resume_round()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'round.resume', null, '{}');
  r := private.nw_current_round();
  if r.status is distinct from 'paused' then
    perform private.nw_fail('round_not_paused');
  end if;
  update public.nw_rounds set clock_anchor = now(), status = 'running' where number = r.number;
  return private.nw_finish(jsonb_build_object('round', r.number));
end;
$$;

-- End of round, pressed by hand after time up so post corrections and a backup can happen first. Last income is
-- already paid by the settle. Regions turn into money at full value, investments at the last trade price (or are
-- kept, if the setting says so), items at item_convert_pct of their price. Shields are lost, HP refills.
create or replace function public.nw_convert_round()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
  v_team record;
  v_regions integer;
  v_assets integer;
  v_items integer;
  v_line record;
  v_amount integer;
  v_item_pct numeric := private.nw_setting('item_convert_pct');
  v_convert_assets boolean := private.nw_flag('convert_investments_each_round')
    or (select max(number) from public.nw_rounds) = (private.nw_current_round()).number;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'round.convert', null, '{}');
  r := private.nw_current_round();
  if r.status is distinct from 'time_up' then
    perform private.nw_fail('round_not_time_up');
  end if;
  perform set_config('nw.t', r.duration_sec::text, true);

  for v_team in select registration_id from public.nw_teams order by code loop
    select coalesce(sum(value), 0)::integer into v_regions from public.nw_regions where owner_id = v_team.registration_id;
    if v_regions > 0 then
      perform private.nw_ledger(v_team.registration_id, 'convert_region', v_regions, p_detail => (
        select jsonb_build_object('regions', jsonb_agg(jsonb_build_object('region_id', id, 'value', value) order by id))
        from public.nw_regions where owner_id = v_team.registration_id));
    end if;

    v_assets := 0;
    if v_convert_assets then
      for v_line in select asset_id, units from public.nw_holdings where registration_id = v_team.registration_id order by asset_id loop
        v_amount := v_line.units * private.nw_trade_price(r.number, v_line.asset_id, r.duration_sec);
        perform private.nw_ledger(v_team.registration_id, 'convert_asset', v_amount, p_asset_id => v_line.asset_id,
          p_units => -v_line.units, p_detail => jsonb_build_object('price', v_amount / v_line.units));
        v_assets := v_assets + v_amount;
      end loop;
    end if;

    v_items := 0;
    for v_line in
      select v.item_id, v.qty, i.price from public.nw_inventory v join public.nw_items i on i.id = v.item_id
      where v.registration_id = v_team.registration_id order by v.item_id
    loop
      v_amount := floor(v_line.qty * v_line.price * v_item_pct / 100);
      perform private.nw_ledger(v_team.registration_id, 'convert_item', v_amount, p_item_id => v_line.item_id, p_item_qty => -v_line.qty);
      v_items := v_items + v_amount;
    end loop;

    perform private.nw_notify(v_team.registration_id, 'round_converted', jsonb_build_object(
      'round', r.number, 'regions', v_regions, 'assets', v_assets, 'items', v_items, 'total', v_regions + v_assets + v_items));
  end loop;

  update public.nw_teams set shield = 0, hp = private.nw_setting('team_max_hp')::integer where true;
  update public.nw_regions set owner_id = null, owned_at = null, shield = 0, hp = private.nw_size_setting('region_hp', size) where true;
  delete from public.nw_pos_slots where true;
  update public.nw_events set status = 'done' where round = r.number and status = 'running';
  update public.nw_rounds set status = 'converted', converted_at = now() where number = r.number;
  perform private.nw_ticker(false);
  perform private.nw_touch('monitor');
  return private.nw_finish(jsonb_build_object('round', r.number));
end;
$$;

-- Clears every bit of progress (not the master data) and gives every team its starting money again. For rehearsals.
create or replace function public.nw_reset_game(p_confirm text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team record;
begin
  perform private.nw_assert_admin();
  if p_confirm is distinct from 'RESET' then
    perform private.nw_fail('confirm_reset');
  end if;
  perform private.nw_begin(null, 'game.reset', null, '{}');

  delete from public.nw_corrections where true;
  delete from public.nw_pos_results where true;
  delete from public.nw_pos_slots where true;
  delete from public.nw_notifications where true;
  delete from public.nw_inventory where true;
  delete from public.nw_holdings where true;
  delete from public.nw_news_purchases where true;
  delete from public.nw_price_ticks where true;
  delete from public.nw_ledger where true;
  delete from public.nw_events where source = 'custom';
  update public.nw_events set status = 'scheduled', stopped_at_sec = null, result = null where status <> 'cancelled';
  update public.nw_rounds set status = 'pending', started_at = null, clock_offset_sec = 0, clock_anchor = null,
    time_up_at = null, last_tick = -1, income_paid = 0, converted_at = null where true;
  update public.nw_regions set owner_id = null, owned_at = null, shield = 0,
    value = private.nw_size_setting('region_value', size), hp = private.nw_size_setting('region_hp', size) where true;
  update public.nw_assets set current_price = base_price where true;
  update public.nw_teams set cash = 0, shield = 0, hp = private.nw_setting('team_max_hp')::integer where true;
  update public.nw_game set current_round = null, leaderboard_mode = 'auto' where id = 1;
  perform private.nw_ticker(false);
  perform private.nw_touch('monitor');
  perform set_config('nw.round', '', true);
  perform set_config('nw.t', '', true);
  for v_team in select registration_id from public.nw_teams order by code loop
    perform private.nw_ledger(v_team.registration_id, 'start_cash', private.nw_setting('start_cash')::integer);
  end loop;
  delete from public.nw_actions where id <> current_setting('nw.action')::bigint;
  return private.nw_finish();
end;
$$;

create or replace function public.nw_set_booth(p_booth public.nw_booth, p_round smallint, p_open boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'booth.set', null, jsonb_build_object('booth', p_booth, 'round', p_round, 'open', p_open));
  insert into public.nw_booth_rounds (booth, round, is_open) values (p_booth, p_round, p_open)
  on conflict (booth, round) do update set is_open = excluded.is_open;
  return private.nw_finish();
end;
$$;

-- Whether the monitor hides the ranking now. Closed in the last freeze_min minutes of the last round, and after it
-- until an admin opens it for the announcement.
create or replace function private.nw_board_closed()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mode text := (select leaderboard_mode from public.nw_game where id = 1);
  v_freeze numeric := private.nw_setting('freeze_min') * 60;
  r public.nw_rounds := private.nw_current_round();
begin
  if v_mode <> 'auto' then
    return v_mode = 'closed';
  end if;
  return v_freeze > 0 and coalesce(
    r.number = (select max(number) from public.nw_rounds) and private.nw_elapsed(r, now()) >= r.duration_sec - v_freeze, false);
end;
$$;

create or replace function public.nw_set_leaderboard(p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'leaderboard.set', null, jsonb_build_object('mode', p_mode));
  if p_mode is null or p_mode not in ('auto', 'open', 'closed') then
    perform private.nw_fail('invalid_input');
  end if;
  update public.nw_game set leaderboard_mode = p_mode where id = 1;
  perform private.nw_touch('monitor');
  return private.nw_finish();
end;
$$;

-- Checks an event's payload. Shared by scheduling and running now.
create or replace function private.nw_check_event(p_type public.nw_event_type, p_payload jsonb, p_duration_sec integer)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not coalesce(case p_type
    when 'investment' then (p_payload ->> 'asset_id') is not null
      and exists (select 1 from public.nw_assets where id = (p_payload ->> 'asset_id')::smallint)
      and (p_payload ->> 'target_pct')::numeric > -100 and p_duration_sec > 0
    when 'region_value' then (p_payload ->> 'pct')::numeric > -100
      and coalesce(p_payload ->> 'scope', 'all') in ('all', 'island', 'province', 'region')
    when 'system_attack' then (p_payload ->> 'damage')::integer > 0
    when 'cash_adjust' then (p_payload ->> 'amount')::integer <> 0 and char_length(btrim(coalesce(p_payload ->> 'reason', ''))) >= 3
  end, false)
  or not coalesce(case coalesce(p_payload ->> 'target', 'all')
    when 'all' then true
    when 'random' then (p_payload ->> 'count')::integer > 0
    when 'teams' then jsonb_array_length(p_payload -> 'registration_ids') > 0
  end, false)
  or (p_payload ->> 'scope' = 'region' and not coalesce(jsonb_array_length(p_payload -> 'region_ids') > 0, false)) then
    perform private.nw_fail('invalid_event');
  end if;
end;
$$;

create or replace function public.nw_schedule_event(
  p_round smallint, p_type public.nw_event_type, p_start_sec integer, p_payload jsonb, p_announce boolean,
  p_announcement text, p_duration_sec integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'event.schedule', null, jsonb_build_object('round', p_round, 'type', p_type, 'payload', p_payload));
  perform private.nw_check_event(p_type, p_payload, p_duration_sec);
  if not exists (select 1 from public.nw_rounds where number = p_round and status in ('pending', 'running', 'paused')) then
    perform private.nw_fail('round_not_open');
  end if;
  -- An event after time up would never run.
  if not coalesce(p_start_sec >= 0 and p_start_sec < (select duration_sec from public.nw_rounds where number = p_round), false) then
    perform private.nw_fail('invalid_event');
  end if;
  insert into public.nw_events (round, type, source, start_sec, duration_sec, payload, announce, announcement, created_by)
  values (p_round, p_type, 'scheduled', p_start_sec, p_duration_sec, p_payload, p_announce, coalesce(p_announcement, ''), (select auth.uid()))
  returning id into v_id;
  return private.nw_finish(jsonb_build_object('event_id', v_id));
end;
$$;

-- A custom event (for example from a lecturer) that happens now. A money adjustment also works between rounds.
create or replace function public.nw_run_event(
  p_key uuid, p_type public.nw_event_type, p_payload jsonb, p_announce boolean, p_announcement text,
  p_duration_sec integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  r public.nw_rounds;
  v_id bigint;
begin
  perform private.nw_assert_admin();
  v_replay := private.nw_begin(p_key, 'event.run', null, jsonb_build_object('type', p_type, 'payload', p_payload));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_check_event(p_type, p_payload, p_duration_sec);
  r := private.nw_current_round();
  if p_type <> 'cash_adjust' and r.status is distinct from 'running' and r.status is distinct from 'paused' then
    perform private.nw_fail('round_not_running');
  end if;
  insert into public.nw_events (round, type, source, start_sec, duration_sec, payload, announce, announcement, created_by)
  values (
    case when r.status in ('running', 'paused', 'time_up') then r.number end, p_type, 'custom', floor(private.nw_t()),
    p_duration_sec, p_payload, p_announce, coalesce(p_announcement, ''), (select auth.uid())
  )
  returning id into v_id;
  perform private.nw_apply_event(v_id);
  return private.nw_finish(jsonb_build_object('event_id', v_id, 'result', (select result from public.nw_events where id = v_id)));
end;
$$;

create or replace function public.nw_cancel_event(p_event_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'event.cancel', null, jsonb_build_object('event_id', p_event_id));
  update public.nw_events set status = 'cancelled' where id = p_event_id and status = 'scheduled';
  if not found then
    perform private.nw_fail('event_not_cancellable');
  end if;
  return private.nw_finish();
end;
$$;

-- Stops a running investment event: its drift ends now.
create or replace function public.nw_stop_event(p_event_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'event.stop', null, jsonb_build_object('event_id', p_event_id));
  update public.nw_events set status = 'stopped', stopped_at_sec = private.nw_t()
  where id = p_event_id and type = 'investment' and status = 'running';
  if not found then
    perform private.nw_fail('event_not_stoppable');
  end if;
  return private.nw_finish();
end;
$$;

-- Gives or takes items by hand, with a reason (a correction). Giving ignores the inventory limit on purpose.
create or replace function public.nw_adjust_items(p_key uuid, p_registration_id uuid, p_item_id smallint, p_qty integer, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
begin
  perform private.nw_assert_admin();
  v_replay := private.nw_begin(p_key, 'items.adjust', p_registration_id,
    jsonb_build_object('item_id', p_item_id, 'qty', p_qty, 'reason', p_reason));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_team(p_registration_id);
  if p_item_id is null or coalesce(p_qty, 0) = 0 or char_length(btrim(coalesce(p_reason, ''))) < 3 then
    perform private.nw_fail('invalid_input');
  end if;
  perform private.nw_ledger(p_registration_id, 'item_adjust', p_item_id => p_item_id, p_item_qty => p_qty,
    p_detail => jsonb_build_object('reason', p_reason));
  return private.nw_finish();
end;
$$;

-- Applies or rejects a post correction. Applying changes the result and moves the difference in reward.
create or replace function public.nw_resolve_correction(p_correction_id bigint, p_apply boolean, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.nw_corrections;
  x public.nw_pos_results;
  v_reward integer;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'correction.resolve', null, jsonb_build_object('id', p_correction_id, 'apply', p_apply));
  select * into c from public.nw_corrections where id = p_correction_id for update;
  if not found or c.status <> 'pending' then
    perform private.nw_fail('correction_done');
  end if;
  select * into x from public.nw_pos_results where id = c.result_id for update;

  if p_apply then
    v_reward := case c.outcome
      when 'win' then coalesce((select nw_win_reward from public.rally_posts where id = x.post_id), private.nw_setting('pos_win_reward')::integer)
      when 'lose' then coalesce((select nw_lose_reward from public.rally_posts where id = x.post_id), private.nw_setting('pos_lose_reward')::integer)
      else 0
    end;
    if v_reward <> x.reward then
      perform private.nw_ledger(x.registration_id, 'adjustment', v_reward - x.reward, p_detail => jsonb_build_object(
        'reason', c.reason, 'correction_id', c.id, 'result_id', x.id, 'from', x.outcome, 'to', c.outcome));
      perform private.nw_notify(x.registration_id, 'adjustment', jsonb_build_object('amount', v_reward - x.reward, 'reason', c.reason));
    end if;
    update public.nw_pos_results set outcome = c.outcome, reward = v_reward where id = x.id;
  end if;

  update public.nw_corrections
  set status = case when p_apply then 'applied'::public.nw_correction_status else 'rejected' end,
      resolved_by = (select auth.uid()), resolved_note = coalesce(p_note, ''), resolved_at = now()
  where id = c.id;
  return private.nw_finish();
end;
$$;

-- ----- RPCs: posts -----

create or replace function private.nw_assert_post(p_post_id uuid)
returns public.rally_posts
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_post public.rally_posts;
begin
  if not (private.is_admin() or private.is_lo_of_post(p_post_id)) then
    raise exception 'You are not assigned to this post' using errcode = '42501';
  end if;
  select p.* into v_post from public.rally_posts p join public.nw_game g on g.competition_id = p.competition_id
  where p.id = p_post_id and g.id = 1;
  if not found then
    perform private.nw_fail('post_not_found');
  end if;
  if not v_post.is_active then
    perform private.nw_fail('post_inactive');
  end if;
  return v_post;
end;
$$;

-- Releases slots nobody saved for pos_slot_timeout_min minutes.
create or replace function private.nw_expire_slots()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.nw_pos_slots
  where claimed_at < now() - make_interval(mins => private.nw_setting('pos_slot_timeout_min')::integer);
$$;

create or replace function public.nw_pos_state(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post public.rally_posts := private.nw_assert_post(p_post_id);
begin
  perform private.nw_settle_if_due();
  return jsonb_build_object(
    'post', jsonb_build_object('id', v_post.id, 'name', v_post.name, 'location', v_post.location,
      'win_reward', coalesce(v_post.nw_win_reward, private.nw_setting('pos_win_reward')::integer),
      'lose_reward', coalesce(v_post.nw_lose_reward, private.nw_setting('pos_lose_reward')::integer)),
    'clock', private.nw_clock(),
    'slots', coalesce((
      select jsonb_agg(private.nw_team_label(s.registration_id)
        || jsonb_build_object('registration_id', s.registration_id, 'claimed_at', s.claimed_at,
             'expires_at', s.claimed_at + make_interval(mins => private.nw_setting('pos_slot_timeout_min')::integer))
        order by s.claimed_at)
      from public.nw_pos_slots s
      where s.post_id = p_post_id
        and s.claimed_at >= now() - make_interval(mins => private.nw_setting('pos_slot_timeout_min')::integer)), '[]'),
    'recent', coalesce((
      select jsonb_agg(x order by x.id desc) from (
        select x.id, x.outcome, x.reward, x.created_at, x.drop_status, i.name as drop_item, t.code, r.team_name as name,
          (select c.status from public.nw_corrections c where c.result_id = x.id order by c.id desc limit 1) as correction
        from public.nw_pos_results x
        join public.nw_teams t on t.registration_id = x.registration_id
        join public.registrations r on r.id = x.registration_id
        left join public.nw_items i on i.id = x.drop_item_id
        where x.post_id = p_post_id order by x.id desc limit 10) x), '[]')
  );
end;
$$;

-- Puts a team in this post's slot. Refused while the team is still at another post.
create or replace function public.nw_pos_claim(p_post_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post public.rally_posts := private.nw_assert_post(p_post_id);
  v_reg uuid := private.nw_find_team(p_code);
  v_other text;
begin
  perform private.nw_begin(null, 'pos.claim', v_reg, jsonb_build_object('post_id', p_post_id));
  perform private.nw_expire_slots();
  select p.name into v_other from public.nw_pos_slots s join public.rally_posts p on p.id = s.post_id
  where s.registration_id = v_reg and s.post_id <> p_post_id;
  if v_other is not null then
    perform private.nw_fail('team_busy', jsonb_build_object('post', v_other));
  end if;
  if not exists (select 1 from public.nw_pos_slots where registration_id = v_reg)
     and (select count(*) from public.nw_pos_slots where post_id = p_post_id) >= 2 then
    perform private.nw_fail('slots_full');
  end if;
  insert into public.nw_pos_slots (registration_id, post_id, claimed_by) values (v_reg, v_post.id, (select auth.uid()))
  on conflict (registration_id) do nothing;
  return private.nw_finish(private.nw_team_label(v_reg) || jsonb_build_object('registration_id', v_reg));
end;
$$;

create or replace function public.nw_pos_release(p_post_id uuid, p_registration_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_post(p_post_id);
  perform private.nw_begin(null, 'pos.release', p_registration_id, jsonb_build_object('post_id', p_post_id));
  delete from public.nw_pos_slots where post_id = p_post_id and registration_id = p_registration_id;
  return private.nw_finish();
end;
$$;

-- Saves the result of every team in the slot at once. p_outcomes is {"registration_id": "win" | "lose" | "surrender"}.
-- Win and lose pay the post's reward; a win may drop an item, lost if the inventory is full.
create or replace function public.nw_pos_save(p_key uuid, p_post_id uuid, p_outcomes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post public.rally_posts := private.nw_assert_post(p_post_id);
  v_replay jsonb;
  r public.nw_rounds;
  v_line record;
  v_reward integer;
  v_item public.nw_items;
  v_status public.nw_drop_status;
  v_result bigint;
  v_summary jsonb := '[]';
  v_chance numeric := coalesce(v_post.nw_drop_chance, private.nw_setting('pos_drop_chance'));
  v_roll integer;
begin
  v_replay := private.nw_begin(p_key, 'pos.save', null, jsonb_build_object('post_id', p_post_id, 'outcomes', p_outcomes));
  if v_replay is not null then
    return v_replay;
  end if;
  r := private.nw_require_playable();
  if jsonb_typeof(p_outcomes) <> 'object' or (select count(*) from jsonb_object_keys(p_outcomes)) not between 1 and 2 then
    perform private.nw_fail('invalid_slots');
  end if;

  -- The same slots as nw_pos_state shows: expired ones are gone.
  perform private.nw_expire_slots();
  for v_line in select e.key::uuid as reg, e.value::public.nw_pos_outcome as outcome from jsonb_each_text(p_outcomes) e loop
    if not exists (select 1 from public.nw_pos_slots where registration_id = v_line.reg and post_id = p_post_id) then
      perform private.nw_fail('team_not_in_slot', private.nw_team_label(v_line.reg));
    end if;
    -- Disqualified while standing at the post: the other team can still be saved, this one only released.
    if private.is_disqualified(v_line.reg) then
      raise exception 'This team has been disqualified' using errcode = '42501';
    end if;
  end loop;

  -- distinct: the same id in upper and lower case is one team.
  for v_line in select distinct on (e.key::uuid) e.key::uuid as reg, e.value::public.nw_pos_outcome as outcome from jsonb_each_text(p_outcomes) e loop
    v_reward := case v_line.outcome
      when 'win' then coalesce(v_post.nw_win_reward, private.nw_setting('pos_win_reward')::integer)
      when 'lose' then coalesce(v_post.nw_lose_reward, private.nw_setting('pos_lose_reward')::integer)
      else 0
    end;
    if v_reward > 0 then
      perform private.nw_ledger(v_line.reg, 'pos_reward', v_reward,
        p_detail => jsonb_build_object('post_id', p_post_id, 'post', v_post.name, 'outcome', v_line.outcome));
    end if;

    v_item := null;
    v_status := 'none';
    if v_line.outcome = 'win' and random() * 100 < v_chance then
      v_roll := floor(random() * coalesce((select sum(drop_weight) from public.nw_items where is_active and drop_weight > 0), 0))::integer;
      select * into v_item from public.nw_items where id = (
        select w.id from (
          select i.id, sum(i.drop_weight) over (order by i.sort, i.id) as upto
          from public.nw_items i where i.is_active and i.drop_weight > 0) w
        where w.upto > v_roll order by w.upto limit 1);
      if v_item.id is not null then
        if private.nw_items_used(v_line.reg) < private.nw_capacity(v_line.reg) then
          perform private.nw_ledger(v_line.reg, 'item_drop', p_item_id => v_item.id, p_item_qty => 1);
          perform private.nw_notify(v_line.reg, 'item_drop', jsonb_build_object('item', v_item.name));
          v_status := 'received';
        else
          perform private.nw_ledger(v_line.reg, 'item_drop_forfeited', p_item_id => v_item.id, p_detail => jsonb_build_object('item', v_item.name));
          perform private.nw_notify(v_line.reg, 'item_forfeited', jsonb_build_object('item', v_item.name));
          v_status := 'forfeited';
        end if;
      end if;
    end if;

    insert into public.nw_pos_results (post_id, registration_id, round, t_sec, outcome, reward, drop_item_id, drop_status, recorded_by)
    values (p_post_id, v_line.reg, r.number, private.nw_t(), v_line.outcome, v_reward, v_item.id, v_status, (select auth.uid()))
    returning id into v_result;
    delete from public.nw_pos_slots where registration_id = v_line.reg;

    v_summary := v_summary || (private.nw_team_label(v_line.reg) || jsonb_build_object(
      'result_id', v_result, 'outcome', v_line.outcome, 'reward', v_reward, 'drop', v_item.name, 'drop_status', v_status));
  end loop;
  return private.nw_finish(jsonb_build_object('results', v_summary));
end;
$$;

create or replace function public.nw_pos_request_correction(p_result_id bigint, p_outcome public.nw_pos_outcome, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.nw_pos_results;
begin
  select * into x from public.nw_pos_results where id = p_result_id;
  if not found then
    perform private.nw_fail('result_not_found');
  end if;
  perform private.nw_assert_post(x.post_id);
  perform private.nw_begin(null, 'pos.correction', x.registration_id, jsonb_build_object('result_id', p_result_id, 'outcome', p_outcome));
  if p_outcome = x.outcome or char_length(btrim(coalesce(p_reason, ''))) < 3 then
    perform private.nw_fail('invalid_input');
  end if;
  if exists (select 1 from public.nw_corrections where result_id = p_result_id and status = 'pending') then
    perform private.nw_fail('correction_pending');
  end if;
  insert into public.nw_corrections (result_id, outcome, reason, requested_by) values (p_result_id, p_outcome, btrim(p_reason), (select auth.uid()));
  return private.nw_finish();
end;
$$;

-- ----- RPCs: booths -----

-- Everything a booth screen needs before a team steps up. No team's HP or shield.
create or replace function public.nw_booth_catalog(p_booth public.nw_booth)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
  v_t numeric;
  v_interval integer := greatest(1, private.nw_setting('trade_price_interval_sec')::integer);
begin
  perform private.nw_assert_staff();
  perform private.nw_settle_if_due();
  r := private.nw_current_round();
  v_t := case when r.number is null then 0 else least(private.nw_elapsed(r, now()), r.duration_sec) end;
  return jsonb_build_object(
    'clock', private.nw_clock(),
    'is_open', not exists (select 1 from public.nw_booth_rounds b where b.booth = p_booth and b.round = r.number and not b.is_open),
    'sell_pct', private.nw_setting('sell_pct'),
    'news_price', private.nw_setting('news_price'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kind', kind, 'amount', amount,
      'is_percent', is_percent, 'price', price) order by sort, id) from public.nw_items where is_active), '[]'),
    'regions', case when p_booth in ('region', 'attack') then coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'island', g.island, 'province', g.province,
        'size', g.size, 'value', g.value, 'owner_id', g.owner_id, 'owner_code', t.code) order by g.name)
      from public.nw_regions g left join public.nw_teams t on t.registration_id = g.owner_id), '[]') end,
    'teams', case when p_booth = 'attack' then coalesce((
      select jsonb_agg(jsonb_build_object('registration_id', t.registration_id, 'code', t.code, 'name', rg.team_name) order by t.code)
      from public.nw_teams t join public.registrations rg on rg.id = t.registration_id where rg.disqualified_at is null), '[]') end,
    'assets', case when p_booth = 'investment' then coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name,
        'trade_price', case when r.number is null then a.base_price else private.nw_trade_price(r.number, a.id, v_t) end)
        order by a.sort, a.id) from public.nw_assets a), '[]') end,
    'next_price_change_sec', case when p_booth = 'investment' then (floor(v_t / v_interval) + 1) * v_interval end,
    'news', case when p_booth = 'news' then (select jsonb_build_object('round', n.round, 'title', n.title)
      from public.nw_news n where n.round = r.number) end
  );
end;
$$;

-- The team at the booth: its own state. HP and shield only at the Defense booth.
create or replace function public.nw_booth_team(p_booth public.nw_booth, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg uuid;
  r public.nw_rounds;
begin
  perform private.nw_assert_staff();
  v_reg := private.nw_find_team(p_code);
  r := private.nw_current_round();
  return private.nw_team_view(v_reg, p_booth = 'defense')
    || jsonb_build_object('news_bought', exists (select 1 from public.nw_news_purchases where registration_id = v_reg and round = r.number));
end;
$$;

create or replace function public.nw_region_buy(p_key uuid, p_registration_id uuid, p_region_id smallint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  g public.nw_regions;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'region.buy', p_registration_id, jsonb_build_object('region_id', p_region_id));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('region');
  perform private.nw_team(p_registration_id);
  select * into g from public.nw_regions where id = p_region_id for update;
  if not found then
    perform private.nw_fail('region_not_found');
  elsif g.owner_id = p_registration_id then
    perform private.nw_fail('region_yours');
  elsif g.owner_id is not null then
    perform private.nw_fail('region_taken');
  end if;
  perform private.nw_ledger(p_registration_id, 'region_buy', -g.value, p_region_id => g.id, p_detail => jsonb_build_object('value', g.value));
  update public.nw_regions set owner_id = p_registration_id, owned_at = now(), hp = private.nw_size_setting('region_hp', size), shield = 0
  where id = g.id;
  return private.nw_finish(jsonb_build_object('region', g.name, 'price', g.value));
end;
$$;

create or replace function public.nw_region_sell(p_key uuid, p_registration_id uuid, p_region_id smallint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  g public.nw_regions;
  v_amount integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'region.sell', p_registration_id, jsonb_build_object('region_id', p_region_id));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('region');
  perform private.nw_team(p_registration_id);
  select * into g from public.nw_regions where id = p_region_id for update;
  if not found or g.owner_id is distinct from p_registration_id then
    perform private.nw_fail('region_lost');
  end if;
  v_amount := floor(g.value * private.nw_setting('sell_pct') / 100);
  update public.nw_regions set owner_id = null, owned_at = null, hp = private.nw_size_setting('region_hp', size), shield = 0 where id = g.id;
  perform private.nw_ledger(p_registration_id, 'region_sell', v_amount, p_region_id => g.id, p_detail => jsonb_build_object('value', g.value));
  return private.nw_finish(jsonb_build_object('region', g.name, 'amount', v_amount));
end;
$$;

create or replace function public.nw_item_trade(p_key uuid, p_registration_id uuid, p_item_id smallint, p_qty integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  v_item public.nw_items;
  v_free integer;
  v_amount integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, case when p_qty > 0 then 'item.buy' else 'item.sell' end, p_registration_id,
    jsonb_build_object('item_id', p_item_id, 'qty', p_qty));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('item');
  perform private.nw_team(p_registration_id);
  select * into v_item from public.nw_items where id = p_item_id;
  if not found or p_qty = 0 then
    perform private.nw_fail('invalid_input');
  end if;

  if p_qty > 0 then
    if not v_item.is_active then
      perform private.nw_fail('item_inactive');
    end if;
    v_free := greatest(0, private.nw_capacity(p_registration_id) - private.nw_items_used(p_registration_id));
    if p_qty > v_free then
      perform private.nw_fail('inventory_full', jsonb_build_object('free', v_free));
    end if;
    v_amount := v_item.price * p_qty;
    perform private.nw_ledger(p_registration_id, 'item_buy', -v_amount, p_item_id => v_item.id, p_item_qty => p_qty,
      p_detail => jsonb_build_object('unit_price', v_item.price));
  else
    v_amount := floor(v_item.price * -p_qty * private.nw_setting('sell_pct') / 100);
    perform private.nw_ledger(p_registration_id, 'item_sell', v_amount, p_item_id => v_item.id, p_item_qty => p_qty,
      p_detail => jsonb_build_object('unit_price', v_item.price));
  end if;
  return private.nw_finish(jsonb_build_object('item', v_item.name, 'qty', abs(p_qty), 'amount', v_amount));
end;
$$;

-- Buys (p_units > 0) or sells (p_units < 0) at the trade price in force when the request arrives. If it is not
-- the price the booth showed, the deal is refused so the booth confirms again at the new price.
create or replace function public.nw_asset_trade(p_key uuid, p_registration_id uuid, p_asset_id smallint, p_units integer, p_expected_price integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  r public.nw_rounds;
  v_price integer;
  v_name text;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, case when p_units > 0 then 'asset.buy' else 'asset.sell' end, p_registration_id,
    jsonb_build_object('asset_id', p_asset_id, 'units', p_units, 'expected_price', p_expected_price));
  if v_replay is not null then
    return v_replay;
  end if;
  r := private.nw_require_playable();
  perform private.nw_require_booth('investment');
  perform private.nw_team(p_registration_id);
  select name into v_name from public.nw_assets where id = p_asset_id;
  if v_name is null or p_units = 0 then
    perform private.nw_fail('invalid_input');
  end if;
  v_price := private.nw_trade_price(r.number, p_asset_id, private.nw_t());
  if p_expected_price is distinct from v_price then
    perform private.nw_fail('price_changed', jsonb_build_object('price', v_price));
  end if;
  perform private.nw_ledger(p_registration_id, case when p_units > 0 then 'asset_buy'::public.nw_ledger_kind else 'asset_sell' end,
    -v_price * p_units, p_asset_id => p_asset_id, p_units => p_units, p_detail => jsonb_build_object('price', v_price));
  return private.nw_finish(jsonb_build_object('asset', v_name, 'units', abs(p_units), 'price', v_price, 'amount', v_price * abs(p_units)));
end;
$$;

create or replace function public.nw_news_buy(p_key uuid, p_registration_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  r public.nw_rounds;
  v_title text;
  v_price integer := private.nw_setting('news_price')::integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'news.buy', p_registration_id, '{}');
  if v_replay is not null then
    return v_replay;
  end if;
  r := private.nw_require_playable();
  perform private.nw_require_booth('news');
  perform private.nw_team(p_registration_id);
  select title into v_title from public.nw_news where round = r.number;
  if v_title is null then
    perform private.nw_fail('news_unavailable');
  end if;
  if exists (select 1 from public.nw_news_purchases where registration_id = p_registration_id and round = r.number) then
    perform private.nw_fail('news_bought');
  end if;
  perform private.nw_ledger(p_registration_id, 'news_buy', -v_price, p_detail => jsonb_build_object('round', r.number));
  insert into public.nw_news_purchases (registration_id, round, price) values (p_registration_id, r.number, v_price);
  perform private.nw_notify(p_registration_id, 'news', jsonb_build_object('round', r.number, 'title', v_title));
  return private.nw_finish(jsonb_build_object('title', v_title, 'price', v_price));
end;
$$;

-- Attack items are all used, whether or not the attack takes anything. No cooldown, the same team again is fine.
create or replace function public.nw_attack_team(p_key uuid, p_registration_id uuid, p_target_id uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  v_damage integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'attack.team', p_registration_id, jsonb_build_object('target_id', p_target_id, 'items', p_items));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('attack');
  perform private.nw_team(p_registration_id);
  if p_target_id = p_registration_id then
    perform private.nw_fail('self_attack');
  end if;
  perform private.nw_team(p_target_id);
  if private.is_disqualified(p_target_id) then
    raise exception 'This team has been disqualified' using errcode = '42501';
  end if;
  v_damage := private.nw_consume(p_registration_id, p_items, 'attack');
  perform private.nw_hit_team(p_target_id, v_damage, p_registration_id);
  -- The booth only learns that the attack landed, never the target's HP or whether it was KO.
  return private.nw_finish(private.nw_team_label(p_target_id) || jsonb_build_object('damage', v_damage));
end;
$$;

-- p_expected_owner_id is the owner the booth saw. If the region changed hands since, the attack is refused
-- ("Oops...") and no item is used.
create or replace function public.nw_attack_region(p_key uuid, p_registration_id uuid, p_region_id smallint, p_expected_owner_id uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  g public.nw_regions;
  v_damage integer;
  v_absorbed integer;
  v_hp integer;
  v_detail jsonb;
  v_min integer := private.nw_setting('attack_region_min_owned')::integer;
  v_protect integer := private.nw_setting('region_protection_min')::integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'attack.region', p_registration_id,
    jsonb_build_object('region_id', p_region_id, 'expected_owner_id', p_expected_owner_id, 'items', p_items));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('attack');
  perform private.nw_team(p_registration_id);
  select * into g from public.nw_regions where id = p_region_id for update;
  if not found or g.owner_id is null or g.owner_id is distinct from p_expected_owner_id then
    perform private.nw_fail('region_changed');
  end if;
  if g.owner_id = p_registration_id then
    perform private.nw_fail('self_attack');
  end if;
  -- At least v_min regions to attack a region, unless every region is owned.
  if exists (select 1 from public.nw_regions where owner_id is null)
     and (select count(*) from public.nw_regions where owner_id = p_registration_id) < v_min then
    perform private.nw_fail('attack_requirement', jsonb_build_object('min', v_min));
  end if;
  if v_protect > 0 and private.nw_t() < v_protect * 60 then
    perform private.nw_fail('region_protected', jsonb_build_object('minute', v_protect));
  end if;

  v_damage := private.nw_consume(p_registration_id, p_items, 'attack');
  v_absorbed := least(g.shield, v_damage);
  v_hp := greatest(0, g.hp - (v_damage - v_absorbed));
  v_detail := jsonb_build_object('attacker_id', p_registration_id, 'damage', v_damage,
    'before', jsonb_build_object('shield', g.shield, 'hp', g.hp), 'after', jsonb_build_object('shield', g.shield - v_absorbed, 'hp', v_hp));

  if v_hp = 0 then
    update public.nw_regions set owner_id = p_registration_id, owned_at = now(), shield = 0, hp = private.nw_size_setting('region_hp', size)
    where id = g.id;
    perform private.nw_ledger(g.owner_id, 'region_lost', p_region_id => g.id, p_detail => v_detail);
    perform private.nw_ledger(p_registration_id, 'region_captured', p_region_id => g.id, p_detail => v_detail);
    perform private.nw_notify(g.owner_id, 'region_lost', jsonb_build_object('region', g.name,
      'by', case when private.nw_flag('show_attacker_name') then private.nw_team_label(p_registration_id) else '{}'::jsonb end));
  else
    update public.nw_regions set shield = g.shield - v_absorbed, hp = v_hp where id = g.id;
    perform private.nw_ledger(g.owner_id, 'region_attacked', p_region_id => g.id, p_detail => v_detail);
    perform private.nw_notify(g.owner_id, 'region_attacked', jsonb_build_object('region', g.name,
      'by', case when private.nw_flag('show_attacker_name') then private.nw_team_label(p_registration_id) else '{}'::jsonb end));
  end if;
  return private.nw_finish(jsonb_build_object('region', g.name, 'damage', v_damage, 'captured', v_hp = 0));
end;
$$;

-- Shields for the team (p_region_id null) or one of its regions. Several shield items at once; they stack.
create or replace function public.nw_shield(p_key uuid, p_registration_id uuid, p_items jsonb, p_region_id smallint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  v_amount integer;
  v_after integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'defense.shield', p_registration_id, jsonb_build_object('region_id', p_region_id, 'items', p_items));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('defense');
  perform private.nw_team(p_registration_id);
  if p_region_id is not null then
    perform 1 from public.nw_regions where id = p_region_id and owner_id = p_registration_id for update;
    if not found then
      perform private.nw_fail('region_lost');
    end if;
  end if;
  v_amount := private.nw_consume(p_registration_id, p_items, 'shield');
  if p_region_id is null then
    update public.nw_teams set shield = shield + v_amount where registration_id = p_registration_id returning shield into v_after;
  else
    update public.nw_regions set shield = shield + v_amount where id = p_region_id returning shield into v_after;
  end if;
  perform private.nw_ledger(p_registration_id, 'shield_added', p_region_id => p_region_id,
    p_detail => jsonb_build_object('amount', v_amount, 'shield_after', v_after));
  return private.nw_finish(jsonb_build_object('amount', v_amount, 'shield', v_after));
end;
$$;

-- One heal item for the team (p_region_id null) or one of its regions, up to max HP. Refused, item kept, at full HP.
create or replace function public.nw_heal(p_key uuid, p_registration_id uuid, p_item_id smallint, p_region_id smallint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  v_item public.nw_items;
  v_hp integer;
  v_max integer;
  v_after integer;
begin
  perform private.nw_assert_staff();
  v_replay := private.nw_begin(p_key, 'defense.heal', p_registration_id, jsonb_build_object('region_id', p_region_id, 'item_id', p_item_id));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_require_playable();
  perform private.nw_require_booth('defense');
  perform private.nw_team(p_registration_id);
  select * into v_item from public.nw_items where id = p_item_id;
  if not found or v_item.kind <> 'heal' then
    perform private.nw_fail('wrong_item');
  end if;
  if p_region_id is null then
    select hp, private.nw_setting('team_max_hp')::integer into v_hp, v_max from public.nw_teams where registration_id = p_registration_id;
  else
    select hp, private.nw_size_setting('region_hp', size) into v_hp, v_max from public.nw_regions
    where id = p_region_id and owner_id = p_registration_id for update;
    if not found then
      perform private.nw_fail('region_lost');
    end if;
  end if;
  if v_hp >= v_max then
    perform private.nw_fail('hp_full');
  end if;
  perform private.nw_consume(p_registration_id, jsonb_build_object(p_item_id::text, 1), 'heal');
  v_after := least(v_max, v_hp + case when v_item.is_percent then floor(v_max * v_item.amount / 100)::integer else v_item.amount end);
  if p_region_id is null then
    update public.nw_teams set hp = v_after where registration_id = p_registration_id;
  else
    update public.nw_regions set hp = v_after where id = p_region_id;
  end if;
  perform private.nw_ledger(p_registration_id, 'healed', p_region_id => p_region_id,
    p_detail => jsonb_build_object('hp_before', v_hp, 'hp_after', v_after));
  return private.nw_finish(jsonb_build_object('hp', v_after, 'max_hp', v_max));
end;
$$;

-- ----- RPCs: the team's phone and the monitor -----

-- The signed-in participant's team. Null when they are not in the game.
create or replace function public.nw_my_team()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg uuid;
  v_slot record;
begin
  select t.registration_id into v_reg
  from public.nw_teams t join public.registration_members m on m.registration_id = t.registration_id
  where m.user_id = (select auth.uid())
  limit 1;
  if v_reg is null then
    return null;
  end if;
  perform private.nw_settle_if_due();
  select p.name, p.location, p.nw_explanation into v_slot
  from public.nw_pos_slots s join public.rally_posts p on p.id = s.post_id
  where s.registration_id = v_reg
    and s.claimed_at >= now() - make_interval(mins => private.nw_setting('pos_slot_timeout_min')::integer);

  return private.nw_team_view(v_reg, true) || jsonb_build_object(
    'clock', private.nw_clock(),
    'qr_token', (select rally_qr_token from public.registrations where id = v_reg),
    'post', case when v_slot.name is not null then jsonb_build_object('name', v_slot.name, 'location', v_slot.location, 'explanation', v_slot.nw_explanation) end,
    'news', coalesce((
      select jsonb_agg(jsonb_build_object('round', n.round, 'title', n.title, 'page_ids', n.page_ids, 'body', n.body) order by n.round desc)
      from public.nw_news_purchases b join public.nw_news n on n.round = b.round where b.registration_id = v_reg), '[]'),
    'notifications', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'data', x.data, 'created_at', x.created_at) order by x.id desc)
      from (select * from public.nw_notifications where registration_id = v_reg order by id desc limit 30) x), '[]')
  );
end;
$$;

-- The Tech Space screens: clock, ranking (money, or total wealth), announced events, prices and region owners.
-- Never HP or shield.
create or replace function public.nw_monitor()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
  v_t numeric;
  v_wealth boolean := (select settings ->> 'leaderboard_metric' from public.nw_game where id = 1) = 'total_wealth';
  v_interval integer := greatest(1, private.nw_setting('trade_price_interval_sec')::integer);
  v_item_pct numeric := private.nw_setting('item_convert_pct');
  v_closed boolean;
begin
  perform private.nw_assert_staff();
  perform private.nw_settle_if_due();
  r := private.nw_current_round();
  v_t := case when r.number is null then 0 else least(private.nw_elapsed(r, now()), r.duration_sec) end;
  v_closed := private.nw_board_closed();

  return jsonb_build_object(
    'clock', private.nw_clock(),
    'version', (select version from public.nw_game where id = 1),
    'metric', case when v_wealth then 'total_wealth' else 'cash' end,
    'leaderboard_closed', v_closed,
    -- Closed: no scores leave the database, so the blur on the screen hides nothing real.
    'leaderboard', case when v_closed then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('rank', x.rank, 'code', x.code, 'name', x.name, 'cash', x.cash, 'score', x.score) order by x.rank)
      from (
        select row_number() over (order by s.score desc, s.code) as rank, s.*
        from (
          select t.code, rg.team_name as name, t.cash,
            t.cash + case when not v_wealth then 0 else
              coalesce((select sum(g.value) from public.nw_regions g where g.owner_id = t.registration_id), 0)
              + coalesce((select sum(h.units * case when r.number is null then a.base_price else private.nw_trade_price(r.number, a.id, v_t) end)
                  from public.nw_holdings h join public.nw_assets a on a.id = h.asset_id where h.registration_id = t.registration_id), 0)
              + coalesce((select sum(floor(v.qty * i.price * v_item_pct / 100))
                  from public.nw_inventory v join public.nw_items i on i.id = v.item_id where v.registration_id = t.registration_id), 0)
            end as score
          from public.nw_teams t join public.registrations rg on rg.id = t.registration_id
          where rg.disqualified_at is null
        ) s
      ) x), '[]') end,
    'ticker', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'text', e.announcement, 'round', e.round) order by e.id desc)
      from (select * from public.nw_events where announce and status in ('running', 'done', 'stopped') order by id desc limit 10) e), '[]'),
    'assets', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'base_price', a.base_price,
        'trade_price', case when r.number is null then a.base_price else private.nw_trade_price(r.number, a.id, v_t) end,
        'ticks', coalesce((select jsonb_agg(jsonb_build_array(p.t_sec, round(p.price)) order by p.tick)
                           from public.nw_price_ticks p where p.round = r.number and p.asset_id = a.id), '[]'))
        order by a.sort, a.id)
      from public.nw_assets a), '[]'),
    'next_price_change_sec', (floor(v_t / v_interval) + 1) * v_interval,
    'owners', coalesce((select jsonb_object_agg(g.id, t.code) from public.nw_regions g join public.nw_teams t on t.registration_id = g.owner_id), '{}')
  );
end;
$$;

-- Is the game set up, and does the signed-in user play in it? For links to the game's pages.
create or replace function public.nw_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ready', exists (select 1 from public.nw_teams),
    'playing', exists (
      select 1 from public.nw_teams t join public.registration_members m on m.registration_id = t.registration_id
      where m.user_id = (select auth.uid()))
  );
$$;

-- What every team may know: the items on sale and who owns each region. Never HP or shield.
create or replace function public.nw_world()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.is_rally_staff() or (public.nw_status() ->> 'playing')::boolean) then
    raise exception 'You are not in this game' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kind', kind, 'amount', amount,
      'is_percent', is_percent, 'price', price) order by sort, id) from public.nw_items where is_active), '[]'),
    'regions', (
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'island', g.island, 'province', g.province,
        'size', g.size, 'value', g.value, 'owner_code', t.code, 'owner_name', rg.team_name) order by g.id)
      from public.nw_regions g left join public.nw_teams t on t.registration_id = g.owner_id
      left join public.registrations rg on rg.id = t.registration_id)
  );
end;
$$;

-- ----- Grants -----

-- Only this game's functions: other private functions are called with the signed-in user's rights (assert_team_quota).
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname like 'nw\_%'
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    if f.nspname = 'public' then
      execute format('grant execute on function %s to authenticated, service_role', f.sig);
    end if;
  end loop;
end;
$$;

-- ----- The 150 regions: 514 kabupaten/kota merged within each province. Size by area: 30 largest large,
-- the next 60 medium, the 60 smallest small. -----

insert into public.nw_regions (id, name, island, province, size, area_km2, districts) values
  (1, 'Aceh Besar', 'Sumatra', 'Aceh', 'medium', 7701, 'Kab. Aceh Besar, Kab. Pidie Jaya, Kab. Aceh Jaya'),
  (2, 'Pidie', 'Sumatra', 'Aceh', 'small', 3356, 'Kab. Pidie, Kota Banda Aceh, Kota Sabang'),
  (3, 'Aceh Barat', 'Sumatra', 'Aceh', 'medium', 13729, 'Kab. Aceh Barat, Kab. Nagan Raya, Kab. Aceh Barat Daya, Kab. Gayo Lues'),
  (4, 'Bireuen', 'Sumatra', 'Aceh', 'medium', 8173, 'Kab. Bireuen, Kab. Aceh Tengah, Kab. Bener Meriah'),
  (5, 'Aceh Selatan', 'Sumatra', 'Aceh', 'medium', 13551, 'Kab. Aceh Selatan, Kab. Aceh Tenggara, Kab. Aceh Singkil, Kota Subulussalam, Kab. Simeulue'),
  (6, 'Aceh Utara', 'Sumatra', 'Aceh', 'small', 2838, 'Kab. Aceh Utara, Kota Lhokseumawe'),
  (7, 'Nias Selatan', 'Sumatra', 'Sumatera Utara', 'medium', 5347, 'Kab. Nias Selatan, Kab. Nias Utara, Kab. Nias, Kota Gunungsitoli, Kab. Nias Barat'),
  (8, 'Aceh Timur', 'Sumatra', 'Aceh', 'medium', 7821, 'Kab. Aceh Timur, Kab. Aceh Tamiang, Kota Langsa'),
  (9, 'Langkat', 'Sumatra', 'Sumatera Utara', 'medium', 6236, 'Kab. Langkat, Kota Binjai'),
  (10, 'Karo', 'Sumatra', 'Sumatera Utara', 'medium', 9858, 'Kab. Karo, Kab. Dairi, Kab. Humbang Hasundutan, Kab. Samosir, Kab. Pakpak Bharat'),
  (11, 'Medan', 'Sumatra', 'Sumatera Utara', 'small', 279, 'Kota Medan'),
  (12, 'Tapanuli Tengah', 'Sumatra', 'Sumatera Utara', 'medium', 12868, 'Kab. Tapanuli Tengah, Kab. Tapanuli Utara, Kab. Tapanuli Selatan, Kota Padangsidimpuan, Kab. Toba, Kota Sibolga'),
  (13, 'Simalungun', 'Sumatra', 'Sumatera Utara', 'small', 4677, 'Kab. Simalungun, Kota Pematangsiantar'),
  (14, 'Deli Serdang', 'Sumatra', 'Sumatera Utara', 'small', 2581, 'Kab. Deli Serdang'),
  (15, 'Serdang Bedagai', 'Sumatra', 'Sumatera Utara', 'small', 2878, 'Kab. Serdang Bedagai, Kab. Batu Bara, Kota Tebing Tinggi'),
  (16, 'Asahan', 'Sumatra', 'Sumatera Utara', 'medium', 7486, 'Kab. Asahan, Kab. Labuhanbatu Utara, Kota Tanjungbalai'),
  (17, 'Pasaman Barat', 'Sumatra', 'Sumatera Barat', 'medium', 7754, 'Kab. Pasaman Barat, Kab. Pasaman'),
  (18, 'Labuhanbatu', 'Sumatra', 'Sumatera Utara', 'large', 20020, 'Kab. Labuhanbatu, Kab. Mandailing Natal, Kab. Labuhanbatu Selatan, Kab. Padang Lawas Utara, Kab. Padang Lawas'),
  (19, 'Agam', 'Sumatra', 'Sumatera Barat', 'medium', 6998, 'Kab. Agam, Kab. Lima Puluh Kota, Kab. Tanah Datar, Kota Payakumbuh, Kota Bukittinggi, Kota Padang Panjang'),
  (20, 'Padang Pariaman', 'Sumatra', 'Sumatera Barat', 'medium', 7380, 'Kab. Padang Pariaman, Kota Pariaman, Kab. Kepulauan Mentawai'),
  (21, 'Padang', 'Sumatra', 'Sumatera Barat', 'small', 694, 'Kota Padang'),
  (22, 'Pesisir Selatan', 'Sumatra', 'Sumatera Barat', 'medium', 12249, 'Kab. Pesisir Selatan, Kab. Dharmasraya, Kab. Solok Selatan'),
  (23, 'Solok', 'Sumatra', 'Sumatera Barat', 'medium', 7032, 'Kab. Solok, Kab. Sijunjung, Kota Solok, Kota Sawahlunto'),
  (24, 'Kampar', 'Sumatra', 'Riau', 'large', 27080, 'Kab. Kampar, Kab. Rokan Hilir, Kab. Rokan Hulu'),
  (25, 'Pekanbaru', 'Sumatra', 'Riau', 'medium', 10503, 'Kota Pekanbaru, Kab. Siak, Kota Dumai'),
  (26, 'Bengkalis', 'Sumatra', 'Riau', 'large', 25567, 'Kab. Bengkalis, Kab. Pelalawan, Kab. Kepulauan Meranti'),
  (27, 'Bengkulu Utara', 'Sumatra', 'Bengkulu', 'medium', 10282, 'Kab. Bengkulu Utara, Kab. Mukomuko, Kab. Lebong'),
  (28, 'Bengkulu', 'Sumatra', 'Bengkulu', 'small', 5109, 'Kota Bengkulu, Kab. Bengkulu Selatan, Kab. Kaur, Kab. Bengkulu Tengah'),
  (29, 'Merangin', 'Sumatra', 'Jambi', 'large', 28151, 'Kab. Merangin, Kab. Bungo, Kab. Tebo, Kab. Sarolangun, Kab. Kerinci, Kota Sungai Penuh'),
  (30, 'Rejang Lebong', 'Sumatra', 'Bengkulu', 'small', 4730, 'Kab. Rejang Lebong, Kab. Seluma, Kab. Kepahiang'),
  (31, 'Musi Rawas', 'Sumatra', 'Sumatera Selatan', 'medium', 15288, 'Kab. Musi Rawas, Kab. Empat Lawang, Kota Lubuk Linggau, Kab. Musi Rawas Utara, Kota Pagar Alam'),
  (32, 'Indragiri Hilir', 'Sumatra', 'Riau', 'large', 26848, 'Kab. Indragiri Hilir, Kab. Indragiri Hulu, Kab. Kuantan Singingi'),
  (33, 'Muaro Jambi', 'Sumatra', 'Jambi', 'medium', 10613, 'Kab. Muaro Jambi, Kab. Batanghari'),
  (34, 'Jambi', 'Sumatra', 'Jambi', 'medium', 10259, 'Kota Jambi, Kab. Tanjung Jabung Barat, Kab. Tanjung Jabung Timur'),
  (35, 'Muara Enim', 'Sumatra', 'Sumatera Selatan', 'medium', 11097, 'Kab. Muara Enim, Kab. Lahat'),
  (36, 'Batam', 'Sumatra', 'Kepulauan Riau', 'small', 1937, 'Kota Batam, Kab. Karimun'),
  (37, 'Ogan Komering Ulu Timur', 'Sumatra', 'Sumatera Selatan', 'medium', 11556, 'Kab. Ogan Komering Ulu Timur, Kab. Ogan Komering Ulu Selatan, Kab. Ogan Komering Ulu'),
  (38, 'Banyuasin', 'Sumatra', 'Sumatera Selatan', 'large', 31402, 'Kab. Banyuasin, Kab. Musi Banyuasin, Kab. Ogan Ilir, Kab. Penukal Abab Lematang Ilir, Kota Prabumulih'),
  (39, 'Tanjung Pinang', 'Sumatra', 'Kepulauan Riau', 'medium', 6234, 'Kota Tanjung Pinang, Kab. Bintan, Kab. Lingga, Kab. Natuna, Kab. Kepulauan Anambas'),
  (40, 'Way Kanan', 'Sumatra', 'Lampung', 'medium', 15146, 'Kab. Way Kanan, Kab. Tulang Bawang, Kab. Lampung Barat, Kab. Tulang Bawang Barat, Kab. Mesuji, Kab. Pesisir Barat'),
  (41, 'Palembang', 'Sumatra', 'Sumatera Selatan', 'medium', 17428, 'Kota Palembang, Kab. Ogan Komering'),
  (42, 'Lampung Tengah', 'Sumatra', 'Lampung', 'medium', 7229, 'Kab. Lampung Tengah, Kab. Lampung Utara'),
  (43, 'Lampung Timur', 'Sumatra', 'Lampung', 'medium', 8785, 'Kab. Lampung Timur, Kab. Tanggamus, Kab. Pesawaran, Kab. Pringsewu, Kota Metro'),
  (44, 'Lampung Selatan', 'Sumatra', 'Lampung', 'small', 2411, 'Kab. Lampung Selatan, Kota Bandar Lampung'),
  (45, 'Bangka', 'Sumatra', 'Kepulauan Bangka Belitung', 'medium', 11818, 'Kab. Bangka, Kota Pangkal Pinang, Kab. Bangka Barat, Kab. Bangka Selatan, Kab. Bangka Tengah'),
  (46, 'Belitung', 'Sumatra', 'Kepulauan Bangka Belitung', 'small', 4852, 'Kab. Belitung, Kab. Belitung Timur'),
  (47, 'Serang', 'Jawa', 'Banten', 'medium', 7984, 'Kab. Serang, Kab. Lebak, Kab. Pandeglang, Kota Serang, Kota Cilegon'),
  (48, 'Tangerang', 'Jawa', 'Banten', 'small', 1372, 'Kab. Tangerang, Kota Tangerang, Kota Tangerang Selatan'),
  (49, 'Sukabumi', 'Jawa', 'Jawa Barat', 'medium', 7844, 'Kab. Sukabumi, Kab. Cianjur, Kota Sukabumi'),
  (50, 'Jakarta Barat', 'Jawa', 'Daerah Khusus Ibukota Jakarta', 'small', 270, 'Kota Jakarta Barat, Kota Jakarta Selatan'),
  (51, 'Bogor', 'Jawa', 'Jawa Barat', 'small', 3303, 'Kab. Bogor, Kota Depok, Kota Bogor'),
  (52, 'Jakarta Timur', 'Jawa', 'Daerah Khusus Ibukota Jakarta', 'small', 392, 'Kota Jakarta Timur, Kota Jakarta Utara, Kota Jakarta Pusat, Kab. Kepulauan Seribu'),
  (53, 'Bekasi', 'Jawa', 'Jawa Barat', 'small', 3384, 'Kab. Bekasi, Kab. Karawang, Kota Bekasi'),
  (54, 'Kab. Bandung', 'Jawa', 'Jawa Barat', 'medium', 6469, 'Kab. Bandung, Kab. Subang, Kab. Sumedang, Kab. Purwakarta'),
  (55, 'Bandung', 'Jawa', 'Jawa Barat', 'small', 1492, 'Kota Bandung, Kab. Bandung Barat, Kota Cimahi'),
  (56, 'Garut', 'Jawa', 'Jawa Barat', 'small', 3101, 'Kab. Garut'),
  (57, 'Tasikmalaya', 'Jawa', 'Jawa Barat', 'medium', 5745, 'Kab. Tasikmalaya, Kab. Ciamis, Kota Tasikmalaya, Kab. Pangandaran, Kota Banjar'),
  (58, 'Cirebon', 'Jawa', 'Jawa Barat', 'medium', 5714, 'Kab. Cirebon, Kab. Indramayu, Kab. Majalengka, Kab. Kuningan, Kota Cirebon'),
  (59, 'Cilacap', 'Jawa', 'Jawa Tengah', 'small', 4522, 'Kab. Cilacap, Kab. Banyumas, Kab. Purbalingga'),
  (60, 'Brebes', 'Jawa', 'Jawa Tengah', 'small', 3913, 'Kab. Brebes, Kab. Tegal, Kab. Pemalang, Kota Tegal'),
  (61, 'Pekalongan', 'Jawa', 'Jawa Tengah', 'small', 1796, 'Kab. Pekalongan, Kab. Batang, Kota Pekalongan'),
  (62, 'Kebumen', 'Jawa', 'Jawa Tengah', 'small', 4572, 'Kab. Kebumen, Kab. Banjarnegara, Kab. Wonosobo, Kab. Purworejo'),
  (63, 'Magelang', 'Jawa', 'Jawa Tengah', 'small', 4184, 'Kab. Magelang, Kab. Boyolali, Kab. Semarang, Kab. Temanggung, Kota Salatiga, Kota Magelang'),
  (64, 'Sleman', 'Jawa', 'Daerah Istimewa Yogyakarta', 'small', 3170, 'Kab. Sleman, Kab. Bantul, Kab. Gunungkidul, Kab. Kulon Progo, Kota Yogyakarta'),
  (65, 'Semarang', 'Jawa', 'Jawa Tengah', 'small', 1381, 'Kota Semarang, Kab. Kendal'),
  (66, 'Klaten', 'Jawa', 'Jawa Tengah', 'small', 2607, 'Kab. Klaten, Kab. Wonogiri'),
  (67, 'Jepara', 'Jawa', 'Jawa Tengah', 'small', 2438, 'Kab. Jepara, Kab. Demak, Kab. Kudus'),
  (68, 'Grobogan', 'Jawa', 'Jawa Tengah', 'medium', 6596, 'Kab. Grobogan, Kab. Pati, Kab. Blora, Kab. Rembang'),
  (69, 'Sragen', 'Jawa', 'Jawa Tengah', 'small', 2338, 'Kab. Sragen, Kab. Karanganyar, Kab. Sukoharjo, Kota Surakarta'),
  (70, 'Ponorogo', 'Jawa', 'Jawa Timur', 'medium', 7355, 'Kab. Ponorogo, Kab. Ngawi, Kab. Trenggalek, Kab. Madiun, Kab. Magetan, Kab. Pacitan, Kota Madiun'),
  (71, 'Bojonegoro', 'Jawa', 'Jawa Timur', 'small', 4286, 'Kab. Bojonegoro, Kab. Tuban'),
  (72, 'Kediri', 'Jawa', 'Jawa Timur', 'small', 3990, 'Kab. Kediri, Kab. Jombang, Kab. Nganjuk, Kota Kediri'),
  (73, 'Blitar', 'Jawa', 'Jawa Timur', 'small', 2923, 'Kab. Blitar, Kab. Tulungagung, Kota Blitar'),
  (74, 'Lamongan', 'Jawa', 'Jawa Timur', 'small', 4022, 'Kab. Lamongan, Kab. Gresik, Kab. Mojokerto, Kota Mojokerto'),
  (75, 'Malang', 'Jawa', 'Jawa Timur', 'small', 3779, 'Kab. Malang, Kota Malang, Kota Batu'),
  (76, 'Sidoarjo', 'Jawa', 'Jawa Timur', 'small', 2257, 'Kab. Sidoarjo, Kab. Pasuruan, Kota Pasuruan'),
  (77, 'Surabaya', 'Jawa', 'Jawa Timur', 'small', 338, 'Kota Surabaya'),
  (78, 'Probolinggo', 'Jawa', 'Jawa Timur', 'medium', 6787, 'Kab. Probolinggo, Kab. Lumajang, Kab. Bondowoso, Kab. Situbondo, Kota Probolinggo'),
  (79, 'Jember', 'Jawa', 'Jawa Timur', 'medium', 6908, 'Kab. Jember, Kab. Banyuwangi'),
  (80, 'Madura', 'Jawa', 'Jawa Timur', 'medium', 5411, 'Kab. Sumenep, Kab. Bangkalan, Kab. Sampang, Kab. Pamekasan'),
  (81, 'Buleleng', 'Bali & Nusa Tenggara', 'Bali', 'small', 3018, 'Kab. Buleleng, Kab. Tabanan, Kab. Jembrana'),
  (82, 'Denpasar', 'Bali & Nusa Tenggara', 'Bali', 'small', 523, 'Kota Denpasar, Kab. Badung'),
  (83, 'Karangasem', 'Bali & Nusa Tenggara', 'Bali', 'small', 2042, 'Kab. Karangasem, Kab. Gianyar, Kab. Bangli, Kab. Klungkung'),
  (84, 'Lombok Barat', 'Bali & Nusa Tenggara', 'Nusa Tenggara Barat', 'small', 1790, 'Kab. Lombok Barat, Kota Mataram, Kab. Lombok Utara'),
  (85, 'Lombok Timur', 'Bali & Nusa Tenggara', 'Nusa Tenggara Barat', 'small', 2769, 'Kab. Lombok Timur, Kab. Lombok Tengah'),
  (86, 'Bima', 'Bali & Nusa Tenggara', 'Nusa Tenggara Barat', 'medium', 15073, 'Kab. Bima, Kab. Sumbawa, Kab. Dompu, Kota Bima, Kab. Sumbawa Barat'),
  (87, 'Sumba Barat Daya', 'Bali & Nusa Tenggara', 'Nusa Tenggara Timur', 'medium', 10899, 'Kab. Sumba Barat Daya, Kab. Sumba Timur, Kab. Sumba Barat, Kab. Sumba Tengah'),
  (88, 'Manggarai', 'Bali & Nusa Tenggara', 'Nusa Tenggara Timur', 'medium', 12072, 'Kab. Manggarai, Kab. Manggarai Timur, Kab. Manggarai Barat, Kab. Ende, Kab. Ngada, Kab. Nagekeo'),
  (89, 'Sikka', 'Bali & Nusa Tenggara', 'Nusa Tenggara Timur', 'medium', 7593, 'Kab. Sikka, Kab. Flores Timur, Kab. Alor, Kab. Lembata'),
  (90, 'Kupang', 'Bali & Nusa Tenggara', 'Nusa Tenggara Timur', 'medium', 6865, 'Kab. Kupang, Kab. Rote Ndao, Kab. Sabu Raijua'),
  (91, 'Timor Tengah Selatan', 'Bali & Nusa Tenggara', 'Nusa Tenggara Timur', 'small', 4091, 'Kab. Timor Tengah Selatan, Kota Kupang'),
  (92, 'Timor Tengah Utara', 'Bali & Nusa Tenggara', 'Nusa Tenggara Timur', 'small', 4858, 'Kab. Timor Tengah Utara, Kab. Belu, Kab. Malaka'),
  (93, 'Sambas', 'Kalimantan', 'Kalimantan Barat', 'medium', 13902, 'Kab. Sambas, Kab. Mempawah, Kab. Bengkayang, Kota Singkawang'),
  (94, 'Pontianak', 'Kalimantan', 'Kalimantan Barat', 'medium', 17098, 'Kota Pontianak, Kab. Kubu Raya, Kab. Landak'),
  (95, 'Ketapang', 'Kalimantan', 'Kalimantan Barat', 'large', 52552, 'Kab. Ketapang, Kab. Sanggau, Kab. Sekadau, Kab. Kayong Utara'),
  (96, 'Sintang', 'Kalimantan', 'Kalimantan Barat', 'large', 63467, 'Kab. Sintang, Kab. Kapuas Hulu, Kab. Melawi'),
  (97, 'Kotawaringin Barat', 'Kalimantan', 'Kalimantan Tengah', 'large', 35630, 'Kab. Kotawaringin Barat, Kab. Seruyan, Kab. Lamandau, Kab. Sukamara'),
  (98, 'Kotawaringin Timur', 'Kalimantan', 'Kalimantan Tengah', 'large', 42226, 'Kab. Kotawaringin Timur, Kab. Kapuas, Kab. Pulang Pisau'),
  (99, 'Palangkaraya', 'Kalimantan', 'Kalimantan Tengah', 'large', 32535, 'Kota Palangkaraya, Kab. Katingan, Kab. Gunung Mas'),
  (100, 'Banjarmasin', 'Kalimantan', 'Kalimantan Selatan', 'small', 2524, 'Kota Banjarmasin, Kab. Barito Kuala'),
  (101, 'Banjar', 'Kalimantan', 'Kalimantan Selatan', 'medium', 8735, 'Kab. Banjar, Kab. Tanah Laut, Kota Banjarbaru'),
  (102, 'Barito Utara', 'Kalimantan', 'Kalimantan Tengah', 'large', 43040, 'Kab. Barito Utara, Kab. Barito Selatan, Kab. Murung Raya, Kab. Barito Timur'),
  (103, 'Hulu Sungai Tengah', 'Kalimantan', 'Kalimantan Selatan', 'medium', 11636, 'Kab. Hulu Sungai Tengah, Kab. Tabalong, Kab. Hulu Sungai Selatan, Kab. Hulu Sungai Utara, Kab. Tapin, Kab. Balangan'),
  (104, 'Tanah Bumbu', 'Kalimantan', 'Kalimantan Selatan', 'medium', 14231, 'Kab. Tanah Bumbu, Kab. Kotabaru'),
  (105, 'Kutai Kartanegara', 'Kalimantan', 'Kalimantan Timur', 'large', 69796, 'Kab. Kutai Kartanegara, Kab. Paser, Kab. Kutai Barat, Kab. Mahakam Ulu'),
  (106, 'Samarinda', 'Kalimantan', 'Kalimantan Timur', 'small', 4423, 'Kota Samarinda, Kota Balikpapan, Kab. Penajam Paser Utara'),
  (107, 'Tarakan', 'Kalimantan', 'Kalimantan Utara', 'large', 69901, 'Kota Tarakan, Kab. Nunukan, Kab. Bulungan, Kab. Malinau, Kab. Tana Tidung'),
  (108, 'Kutai Timur', 'Kalimantan', 'Kalimantan Timur', 'large', 52732, 'Kab. Kutai Timur, Kab. Berau, Kota Bontang'),
  (109, 'Mamuju', 'Sulawesi', 'Sulawesi Barat', 'medium', 13616, 'Kab. Mamuju, Kab. Pasangkayu, Kab. Mamasa, Kab. Mamuju Tengah'),
  (110, 'Polewali Mandar', 'Sulawesi', 'Sulawesi Barat', 'small', 2975, 'Kab. Polewali Mandar, Kab. Majene'),
  (111, 'Makassar', 'Sulawesi', 'Sulawesi Selatan', 'small', 2505, 'Kota Makassar, Kab. Maros, Kab. Pangkajene dan Kepulauan'),
  (112, 'Gowa', 'Sulawesi', 'Sulawesi Selatan', 'small', 2366, 'Kab. Gowa, Kab. Takalar'),
  (113, 'Pinrang', 'Sulawesi', 'Sulawesi Selatan', 'medium', 7307, 'Kab. Pinrang, Kab. Toraja Utara, Kab. Tana Toraja, Kab. Enrekang, Kota Palopo'),
  (114, 'Sidenreng Rappang', 'Sulawesi', 'Sulawesi Selatan', 'small', 4612, 'Kab. Sidenreng Rappang, Kab. Soppeng, Kab. Barru, Kota Parepare'),
  (115, 'Palu', 'Sulawesi', 'Sulawesi Tengah', 'medium', 5581, 'Kota Palu, Kab. Sigi'),
  (116, 'Wajo', 'Sulawesi', 'Sulawesi Selatan', 'large', 19575, 'Kab. Wajo, Kab. Luwu, Kab. Luwu Utara, Kab. Luwu Timur'),
  (117, 'Parigi Moutong', 'Sulawesi', 'Sulawesi Tengah', 'large', 18338, 'Kab. Parigi Moutong, Kab. Donggala, Kab. Toli-Toli, Kab. Buol'),
  (118, 'Bulukumba', 'Sulawesi', 'Sulawesi Selatan', 'small', 4391, 'Kab. Bulukumba, Kab. Jeneponto, Kab. Sinjai, Kab. Bantaeng, Kab. Kepulauan Selayar'),
  (119, 'Bone', 'Sulawesi', 'Sulawesi Selatan', 'small', 4568, 'Kab. Bone'),
  (120, 'Poso', 'Sulawesi', 'Sulawesi Tengah', 'large', 26278, 'Kab. Poso, Kab. Morowali, Kab. Tojo Una Una, Kab. Morowali Utara'),
  (121, 'Kolaka', 'Sulawesi', 'Sulawesi Tenggara', 'medium', 6951, 'Kab. Kolaka, Kab. Kolaka Timur'),
  (122, 'Konawe', 'Sulawesi', 'Sulawesi Tenggara', 'medium', 12504, 'Kab. Konawe, Kab. Kolaka Utara, Kab. Konawe Utara'),
  (123, 'Konawe Selatan', 'Sulawesi', 'Sulawesi Tenggara', 'medium', 12788, 'Kab. Konawe Selatan, Kab. Muna, Kab. Bombana, Kab. Buton Tengah, Kab. Muna Barat, Kab. Buton Utara'),
  (124, 'Kendari', 'Sulawesi', 'Sulawesi Tenggara', 'small', 970, 'Kota Kendari, Kab. Konawe Kepulauan'),
  (125, 'Bau Bau', 'Sulawesi', 'Sulawesi Tenggara', 'small', 2926, 'Kota Bau Bau, Kab. Buton, Kab. Wakatobi, Kab. Buton Selatan'),
  (126, 'Banggai', 'Sulawesi', 'Sulawesi Tengah', 'medium', 11299, 'Kab. Banggai, Kab. Banggai Kepulauan, Kab. Banggai Laut'),
  (127, 'Kab. Gorontalo', 'Sulawesi', 'Gorontalo', 'medium', 10065, 'Kab. Gorontalo, Kab. Pohuwato, Kab. Boalemo, Kab. Gorontalo Utara'),
  (128, 'Gorontalo', 'Sulawesi', 'Gorontalo', 'small', 1960, 'Kota Gorontalo, Kab. Bone Bolango'),
  (129, 'Bolaang Mongondow', 'Sulawesi', 'Sulawesi Utara', 'medium', 6817, 'Kab. Bolaang Mongondow, Kota Kotamobagu, Kab. Bolaang Mongondow Utara, Kab. Bolaang Mongondow Selatan'),
  (130, 'Minahasa Selatan', 'Sulawesi', 'Sulawesi Utara', 'small', 3068, 'Kab. Minahasa Selatan, Kab. Minahasa Tenggara, Kab. Bolaang Mongondow Timur'),
  (131, 'Manado', 'Sulawesi', 'Sulawesi Utara', 'small', 1484, 'Kota Manado, Kab. Minahasa Utara, Kota Bitung'),
  (132, 'Minahasa', 'Sulawesi', 'Sulawesi Utara', 'small', 3119, 'Kab. Minahasa, Kab. Kepulauan Sangihe, Kota Tomohon, Kab. Kepulauan Talaud, Kab. Kep. Siau Tagulandang Biaro'),
  (133, 'Ternate', 'Maluku', 'Maluku Utara', 'small', 4103, 'Kota Ternate, Kab. Halmahera Barat, Kota Tidore Kepulauan'),
  (134, 'Halmahera Selatan', 'Maluku', 'Maluku Utara', 'large', 21623, 'Kab. Halmahera Selatan, Kab. Halmahera Tengah, Kab. Kepulauan Sula, Kab. Halmahera Timur, Kab. Pulau Taliabu'),
  (135, 'Halmahera Utara', 'Maluku', 'Maluku Utara', 'medium', 5740, 'Kab. Halmahera Utara, Kab. Pulau Morotai'),
  (136, 'Ambon', 'Maluku', 'Maluku', 'medium', 8829, 'Kota Ambon, Kab. Buru, Kab. Buru Selatan'),
  (137, 'Maluku Tengah', 'Maluku', 'Maluku', 'large', 18993, 'Kab. Maluku Tengah, Kab. Seram Bagian Barat, Kab. Seram Bagian Timur'),
  (138, 'Kepulauan Tanimbar', 'Maluku', 'Maluku', 'large', 18312, 'Kab. Kepulauan Tanimbar, Kab. Maluku Tenggara, Kab. Kepulauan Aru, Kab. Maluku Barat Daya, Kota Tual'),
  (139, 'Sorong', 'Papua', 'Papua Barat Daya', 'small', 206, 'Kota Sorong'),
  (140, 'Kab. Sorong', 'Papua', 'Papua Barat Daya', 'large', 38897, 'Kab. Sorong, Kab. Raja Ampat, Kab. Sorong Selatan, Kab. Maybrat, Kab. Tambrauw'),
  (141, 'Fak Fak', 'Papua', 'Papua Barat', 'large', 32462, 'Kab. Fak Fak, Kab. Kaimana, Kab. Teluk Wondama'),
  (142, 'Manokwari', 'Papua', 'Papua Barat', 'large', 27847, 'Kab. Manokwari, Kab. Teluk Bintuni, Kab. Pegunungan Arfak, Kab. Manokwari Selatan'),
  (143, 'Biak Numfor', 'Papua', 'Papua', 'medium', 16126, 'Kab. Biak Numfor, Kab. Kepulauan Yapen, Kab. Waropen, Kab. Supiori'),
  (144, 'Mimika', 'Papua', 'Papua Tengah', 'large', 42058, 'Kab. Mimika, Kab. Nabire, Kab. Paniai, Kab. Dogiyai, Kab. Deiyai'),
  (145, 'Puncak Jaya', 'Papua', 'Papua Tengah', 'large', 19022, 'Kab. Puncak Jaya, Kab. Puncak, Kab. Intan Jaya'),
  (146, 'Jayawijaya', 'Papua', 'Papua Pegunungan', 'large', 22391, 'Kab. Jayawijaya, Kab. Tolikara, Kab. Lanny Jaya, Kab. Nduga, Kab. Yalimo, Kab. Mamberamo Tengah'),
  (147, 'Yahukimo', 'Papua', 'Papua Pegunungan', 'large', 30118, 'Kab. Yahukimo, Kab. Pegunungan Bintang'),
  (148, 'Merauke', 'Papua', 'Papua Selatan', 'large', 117859, 'Kab. Merauke, Kab. Asmat, Kab. Mappi, Kab. Boven Digoel'),
  (149, 'Kab. Jayapura', 'Papua', 'Papua', 'large', 64422, 'Kab. Jayapura, Kab. Keerom, Kab. Sarmi, Kab. Mamberamo Raya'),
  (150, 'Jayapura', 'Papua', 'Papua', 'small', 835, 'Kota Jayapura');

update public.nw_regions
set value = private.nw_size_setting('region_value', size), hp = private.nw_size_setting('region_hp', size);

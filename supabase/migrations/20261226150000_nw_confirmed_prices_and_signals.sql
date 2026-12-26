-- Nusantara War: a booth charges the price its screen showed, and every screen hears about changes it used to miss.

-- ----- The price the LO confirmed -----

-- An event or an admin can change a price while the confirmation is open: the deal is then refused with the new price on
-- the screen, as investments already were. Without an expected price nothing is compared.
drop function public.nw_region_buy(uuid, uuid, smallint);
create or replace function public.nw_region_buy(p_key uuid, p_registration_id uuid, p_region_id smallint, p_expected_value integer default null)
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
  elsif p_expected_value <> g.value then
    perform private.nw_fail('price_changed');
  end if;
  perform private.nw_ledger(p_registration_id, 'region_buy', -g.value, p_region_id => g.id, p_detail => jsonb_build_object('value', g.value));
  update public.nw_regions set owner_id = p_registration_id, owned_at = now(), hp = private.nw_size_setting('region_hp', size), shield = 0
  where id = g.id;
  return private.nw_finish(jsonb_build_object('region', g.name, 'price', g.value));
end;
$$;

drop function public.nw_region_sell(uuid, uuid, smallint);
create or replace function public.nw_region_sell(p_key uuid, p_registration_id uuid, p_region_id smallint, p_expected_value integer default null,
  p_expected_sell_pct integer default null)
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
  elsif p_expected_value <> g.value or p_expected_sell_pct <> private.nw_setting('sell_pct') then
    perform private.nw_fail('price_changed');
  end if;
  v_amount := floor(g.value * private.nw_setting('sell_pct') / 100);
  update public.nw_regions set owner_id = null, owned_at = null, hp = private.nw_size_setting('region_hp', size), shield = 0 where id = g.id;
  perform private.nw_ledger(p_registration_id, 'region_sell', v_amount, p_region_id => g.id, p_detail => jsonb_build_object('value', g.value));
  return private.nw_finish(jsonb_build_object('region', g.name, 'amount', v_amount));
end;
$$;

drop function public.nw_item_trade(uuid, uuid, smallint, integer);
create or replace function public.nw_item_trade(p_key uuid, p_registration_id uuid, p_item_id smallint, p_qty integer, p_expected_price integer default null,
  p_expected_sell_pct integer default null)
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
  elsif p_expected_price <> v_item.price or (p_qty < 0 and p_expected_sell_pct <> private.nw_setting('sell_pct')) then
    perform private.nw_fail('price_changed');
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

drop function public.nw_news_buy(uuid, uuid);
create or replace function public.nw_news_buy(p_key uuid, p_registration_id uuid, p_expected_price integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  r public.nw_rounds;
  v_title text;
  v_price integer;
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
  -- Read after the game is locked: an admin may have saved a new price while this waited.
  v_price := private.nw_setting('news_price')::integer;
  if p_expected_price <> v_price then
    perform private.nw_fail('price_changed');
  end if;
  perform private.nw_ledger(p_registration_id, 'news_buy', -v_price, p_detail => jsonb_build_object('round', r.number));
  insert into public.nw_news_purchases (registration_id, round, price) values (p_registration_id, r.number, v_price);
  perform private.nw_notify(p_registration_id, 'news', jsonb_build_object('round', r.number, 'title', v_title));
  return private.nw_finish(jsonb_build_object('title', v_title, 'price', v_price));
end;
$$;

-- A new function is open to everyone until these grants.
revoke all on function public.nw_region_buy(uuid, uuid, smallint, integer), public.nw_region_sell(uuid, uuid, smallint, integer, integer),
  public.nw_item_trade(uuid, uuid, smallint, integer, integer, integer), public.nw_news_buy(uuid, uuid, integer) from public, anon;
grant execute on function public.nw_region_buy(uuid, uuid, smallint, integer), public.nw_region_sell(uuid, uuid, smallint, integer, integer),
  public.nw_item_trade(uuid, uuid, smallint, integer, integer, integer), public.nw_news_buy(uuid, uuid, integer) to authenticated, service_role;

-- ----- Signals -----

-- The ticker signals the big screens while a round runs. Outside one, every action does.
create or replace function private.nw_finish(p_response jsonb default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.nw_actions set response = p_response where id = current_setting('nw.action')::bigint;
  update public.nw_game set version = version + 1, updated_at = now() where id = 1;
  if (private.nw_current_round()).status is distinct from 'running' then
    perform private.nw_touch('monitor');
  end if;
  return p_response;
end;
$$;

-- Also releases slots nobody saved, so the team's phone stops saying it is at that post.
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
    perform private.nw_expire_slots();
  end if;
  perform private.nw_touch('monitor');
end;
$$;

-- A disqualification reaches the team's phone and the ranking on the big screens. Not "update of disqualified_at": the
-- site writes only the reason, and another trigger fills in the time.
create function private.nw_touch_disqualified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.nw_teams where registration_id = new.id) then
    -- The game lock first, like every action in the game, so the two signals can't deadlock with one.
    perform 1 from public.nw_game where id = 1 for update;
    perform private.nw_touch(new.id::text);
    perform private.nw_touch('monitor');
  end if;
  return null;
end;
$$;
revoke all on function private.nw_touch_disqualified() from public;
create trigger registrations_nw_touch_disqualified after update on public.registrations for each row
  when (old.disqualified_at is distinct from new.disqualified_at) execute function private.nw_touch_disqualified();

-- An open booth shows the news price and what a sale pays, and both are settings.
create trigger nw_game_touch_settings after update of settings on public.nw_game for each statement execute function private.nw_touch_game();

-- Adds 'disqualified'.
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
    and s.claimed_at >= private.nw_slot_cutoff();

  return private.nw_team_view(v_reg, true) || jsonb_build_object(
    'clock', private.nw_clock(),
    'disqualified', private.is_disqualified(v_reg),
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

-- A part that is not given stays as it is: two admins can save the length and the multiplier in the same moment.
create or replace function public.nw_update_round(p_number smallint, p_duration_min integer default null, p_multiplier numeric default null)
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
  update public.nw_rounds
  set duration_sec = coalesce(p_duration_min * 60, duration_sec), value_multiplier = coalesce(p_multiplier, value_multiplier)
  where number = p_number and status = 'pending';
  if not found then
    perform private.nw_fail('round_not_pending');
  end if;
  return private.nw_finish();
end;
$$;

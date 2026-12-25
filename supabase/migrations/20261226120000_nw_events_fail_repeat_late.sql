-- Nusantara War: admin events that fail, repeat or come too late (found in the review of 25 Dec).

-- Never Rp0: a very low price used to round down to it.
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
  return greatest(100, round(coalesce(v_price, (select current_price from public.nw_assets where id = p_asset_id)) / 100) * 100)::integer;
end;
$$;

-- "All teams" leaves out disqualified teams too: one of them with little money stopped a cut for everyone.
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
      return query select t.registration_id from public.nw_teams t where not private.is_disqualified(t.registration_id) order by t.code;
  end case;
end;
$$;

-- A cut happens for every target or for none. When a team is short, the error says which one.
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
  v_targets uuid[];
  v_short jsonb;
  v_reg uuid;
begin
  select * into e from public.nw_events where id = p_event_id for update;
  perform set_config('nw.t', e.start_sec::text, true);

  case e.type
    when 'investment' then
      update public.nw_events set status = 'running' where id = e.id;
    when 'region_value' then
      v_pct := (e.payload ->> 'pct')::numeric;
      with changed as (
        update public.nw_regions g
        set value = greatest(0, round(g.value * (1 + v_pct / 100) / 100) * 100)
        where case e.payload ->> 'scope'
          when 'island' then g.island = e.payload ->> 'scope_value'
          when 'province' then g.province = e.payload ->> 'scope_value'
          when 'region' then g.id in (select (jsonb_array_elements_text(e.payload -> 'region_ids'))::smallint)
          else true
        end
        returning g.owner_id
      )
      select count(*), array_agg(distinct owner_id) into v_count, v_targets from changed;
      -- The owners' phones show the value.
      perform private.nw_touch(x::text) from unnest(v_targets) x;
      update public.nw_events set status = 'done', result = jsonb_build_object('regions', v_count) where id = e.id;
    when 'system_attack' then
      for v_reg in select * from private.nw_event_targets(e.payload) loop
        v_hits := v_hits || (jsonb_build_object('registration_id', v_reg)
          || private.nw_hit_team(v_reg, (e.payload ->> 'damage')::integer, null));
      end loop;
      update public.nw_events set status = 'done', result = jsonb_build_object('teams', v_hits) where id = e.id;
    when 'cash_adjust' then
      v_amount := (e.payload ->> 'amount')::integer;
      v_targets := array(select private.nw_event_targets(e.payload));
      select private.nw_team_label(t.registration_id) || jsonb_build_object('need', -v_amount, 'cash', t.cash) into v_short
      from public.nw_teams t where t.registration_id = any(v_targets) and t.cash + v_amount < 0 order by t.code limit 1;
      if v_short is not null then
        perform private.nw_fail('event_team_short', v_short);
      end if;
      foreach v_reg in array v_targets loop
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

-- Keeps the numbers of the error too, for the admin's event list.
create or replace function private.nw_apply_event_safely(p_event_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_detail text;
begin
  begin
    perform private.nw_apply_event(p_event_id);
  exception when others then
    get stacked diagnostics v_detail = pg_exception_detail;
    update public.nw_events set status = 'done', result = jsonb_build_object('error', sqlerrm, 'detail', v_detail) where id = p_event_id;
  end;
end;
$$;

drop function public.nw_schedule_event(smallint, public.nw_event_type, integer, jsonb, boolean, text, integer);

-- With a key, so sending it again after a lost connection doesn't plan the same event twice.
create or replace function public.nw_schedule_event(
  p_round smallint, p_type public.nw_event_type, p_start_sec integer, p_payload jsonb, p_announce boolean,
  p_announcement text, p_duration_sec integer default null, p_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_replay jsonb;
  v_id bigint;
begin
  perform private.nw_assert_admin();
  v_replay := private.nw_begin(p_key, 'event.schedule', null, jsonb_build_object('round', p_round, 'type', p_type, 'payload', p_payload,
    'start_sec', p_start_sec, 'duration_sec', p_duration_sec, 'announce', p_announce, 'announcement', p_announcement));
  if v_replay is not null then
    return v_replay;
  end if;
  perform private.nw_check_event(p_type, p_payload, p_duration_sec);
  if not exists (select 1 from public.nw_rounds where number = p_round and status in ('pending', 'running', 'paused')) then
    perform private.nw_fail('round_not_open');
  end if;
  -- An event after time up would never run.
  if coalesce(p_start_sec, -1) < 0 then
    perform private.nw_fail('invalid_event');
  end if;
  if p_start_sec >= (select duration_sec from public.nw_rounds where number = p_round) then
    perform private.nw_fail('event_after_end', (select jsonb_build_object('minute', duration_sec / 60) from public.nw_rounds where number = p_round));
  end if;
  -- A minute already played would run at once, and a price change could end before it began.
  if p_start_sec < private.nw_t() and (private.nw_current_round()).number = p_round then
    perform private.nw_fail('event_in_past', jsonb_build_object('minute', ceil(private.nw_t() / 60)));
  end if;
  insert into public.nw_events (round, type, source, start_sec, duration_sec, payload, announce, announcement, created_by)
  values (p_round, p_type, 'scheduled', p_start_sec, p_duration_sec, p_payload, p_announce, coalesce(p_announcement, ''), (select auth.uid()))
  returning id into v_id;
  return private.nw_finish(jsonb_build_object('event_id', v_id));
end;
$$;

-- The key covers the whole form: a changed duration or text is refused instead of answered with "done".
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
  v_replay := private.nw_begin(p_key, 'event.run', null, jsonb_build_object('type', p_type, 'payload', p_payload,
    'duration_sec', p_duration_sec, 'announce', p_announce, 'announcement', p_announcement));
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

-- The same interval as nw_trade_price.
create or replace function public.nw_booth_catalog(p_booth public.nw_booth)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
  v_t numeric;
  v_interval integer := greatest(1, private.nw_setting('price_tick_sec')::integer, private.nw_setting('trade_price_interval_sec')::integer);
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

-- A new function is open to everyone until these grants.
revoke all on function public.nw_schedule_event(smallint, public.nw_event_type, integer, jsonb, boolean, text, integer, uuid) from public, anon;
grant execute on function public.nw_schedule_event(smallint, public.nw_event_type, integer, jsonb, boolean, text, integer, uuid) to authenticated, service_role;

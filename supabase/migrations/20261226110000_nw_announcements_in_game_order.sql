-- The big screens show the announcement that happened last. Before, they showed the event created last, so a scheduled
-- event was hidden behind a manual one that was created after it but ran earlier. Only 'ticker' changes in this function.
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
  v_interval integer := greatest(1, private.nw_setting('price_tick_sec')::integer, private.nw_setting('trade_price_interval_sec')::integer);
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
      select jsonb_agg(jsonb_build_object('id', e.id, 'text', e.announcement, 'round', e.round) order by e.pos)
      from (
        -- An event run between rounds has no round: it comes after everything in the last round started before it.
        select v.*, row_number() over (order by
          coalesce(v.round, (select max(n.number) from public.nw_rounds n where n.started_at <= v.created_at), 0) desc,
          (v.round is null) desc, v.start_sec desc, v.id desc) as pos
        from public.nw_events v
        where v.announce and v.status in ('running', 'done', 'stopped') and not coalesce(v.result ? 'error', false)
        order by pos limit 10
      ) e), '[]'),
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

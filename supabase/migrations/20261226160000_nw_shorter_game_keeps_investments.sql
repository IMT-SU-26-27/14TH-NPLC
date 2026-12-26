-- Nusantara War: making the game shorter cannot leave teams with investments nobody pays out any more.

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
  -- Only the last round always pays out investments, so a round already converted cannot become the last one while
  -- teams hold any.
  if exists (select 1 from public.nw_rounds where number = v_count and status = 'converted')
     and exists (select 1 from public.nw_holdings) then
    perform private.nw_fail('investments_not_converted');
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

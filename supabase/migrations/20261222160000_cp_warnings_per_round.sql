-- Warnings for leaving the contest page now count from the start of the current run (22 Dec 2026). The final runs in the
-- same competition as the preliminary, so a finalist with two warnings from the preliminary was at three after leaving
-- the page once in the final. Earlier warnings stay in the activity list.

-- How many warnings a team has in the current run of its contest. Runs with the caller's rights: admins and the server
-- can read the events, anyone else gets 0.
create function public.cp_team_warnings(p_registration_id uuid)
returns bigint
language sql
stable
set search_path = ''
as $$
  select count(*)
  from public.cp_focus_events e
  join public.cp_sessions s on s.competition_id = e.competition_id
  where e.registration_id = p_registration_id and e.is_warning and e.left_at >= s.started_at;
$$;

revoke all on function public.cp_team_warnings(uuid) from public, anon;
grant execute on function public.cp_team_warnings(uuid) to authenticated, service_role;

-- Unchanged except for the warnings column.
create or replace function public.admin_cp_focus_summary(p_competition_id uuid, p_kind public.cp_focus_kind, p_min_ms integer)
returns table (
  registration_id uuid,
  team_name text,
  warnings bigint,
  disqualified boolean,
  events bigint,
  total_ms bigint,
  longest_ms integer,
  tab_hidden bigint,
  window_blur bigint,
  fullscreen_exit bigint,
  open_events bigint,
  last_left_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.registration_id,
    r.team_name,
    public.cp_team_warnings(e.registration_id),
    r.disqualified_at is not null,
    count(*),
    coalesce(sum(e.duration_ms), 0),
    max(e.duration_ms),
    count(*) filter (where e.kind = 'tab_hidden'),
    count(*) filter (where e.kind = 'window_blur'),
    count(*) filter (where e.kind = 'fullscreen_exit'),
    count(*) filter (where e.returned_at is null),
    max(e.left_at)
  from public.cp_focus_events e
  join public.registrations r on r.id = e.registration_id
  where private.is_admin()
    and e.competition_id = p_competition_id
    and (p_kind is null or e.kind = p_kind)
    and (e.returned_at is null or e.duration_ms >= coalesce(p_min_ms, 0))
  group by e.registration_id, r.team_name, r.disqualified_at
  order by 3 desc, count(*) filter (where e.returned_at is null) desc, coalesce(sum(e.duration_ms), 0) desc, count(*) desc, r.team_name;
$$;

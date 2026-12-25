-- The schedule only drives the countdown, but a contest started well before it (a trial run) ended before
-- scheduled_start_at, and this check refused the start.
alter table public.cp_sessions drop constraint cp_sessions_schedule;

-- Replaces the finalists in one step. As a separate delete and insert, two admins saving at the same moment stored both
-- lists together, and a page opened earlier could still change the finalists while the final was running.
create or replace function public.cp_save_finalists(p_competition_id uuid, p_registration_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can choose the finalists' using errcode = '42501';
  end if;

  perform 1 from public.cp_sessions
  where competition_id = p_competition_id and round = 'preliminary' and status = 'ended'
  for update;
  if not found then
    raise exception 'The finalists can only be changed after the preliminary has ended' using errcode = 'P0001';
  end if;

  delete from public.cp_finalists where competition_id = p_competition_id and registration_id <> all (p_registration_ids);
  insert into public.cp_finalists (registration_id, competition_id)
  select id, p_competition_id from unnest(p_registration_ids) as id
  on conflict (registration_id) do nothing;
end;
$$;
revoke all on function public.cp_save_finalists(uuid, uuid[]) from public, anon;
grant execute on function public.cp_save_finalists(uuid, uuid[]) to authenticated;

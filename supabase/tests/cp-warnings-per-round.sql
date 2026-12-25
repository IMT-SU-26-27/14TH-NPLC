-- Checks that warnings count from the start of the current run, so a finalist starts the final at 0. It creates its own
-- competition and team and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-warnings-per-round.sql
-- It returns "cp-warnings-per-round: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-warnings-test@example.invalid', 'authenticated', 'authenticated');
  update public.profiles set role = 'admin' where id = u;
  insert into public.competitions (slug, name, type)
  values ('zz-warnings-test', 'Warnings test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name) values (c, u, 'Warnings test') returning id into r;
  insert into public.cp_sessions (competition_id, duration_seconds) values (c, 7200) on conflict (competition_id) do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  update public.cp_sessions set status = 'live' where competition_id = c;
  -- The whole test is one transaction, so now() stands still: move the first run an hour back.
  update public.cp_sessions set started_at = now() - interval '1 hour' where competition_id = c;
  insert into public.cp_focus_events (competition_id, registration_id, kind, left_at, returned_at, is_warning)
  values (c, r, 'tab_hidden', now() - interval '30 minutes', now() - interval '29 minutes', true),
         (c, r, 'tab_hidden', now() - interval '20 minutes', now() - interval '19 minutes', true);
  update public.cp_sessions set status = 'paused' where competition_id = c;
  update public.cp_sessions set status = 'live' where competition_id = c;
  if public.cp_team_warnings(r) <> 2 then
    raise exception 'FAILED: a pause keeps the warnings';
  end if;

  update public.cp_sessions set status = 'ended' where competition_id = c;
  if public.cp_team_warnings(r) <> 2 then
    raise exception 'FAILED: the warnings stay after the end, for the review';
  end if;

  update public.cp_sessions set status = 'live' where competition_id = c;
  if public.cp_team_warnings(r) <> 0 then
    raise exception 'FAILED: a new run starts at 0';
  end if;
  insert into public.cp_focus_events (competition_id, registration_id, kind, left_at, returned_at, is_warning)
  values (c, r, 'tab_hidden', now(), now() + interval '10 seconds', true);
  if (select warnings from public.admin_cp_focus_summary(c, null, 0)) <> 1 then
    raise exception 'FAILED: the admin summary counts the current run only';
  end if;
end;
$$;

select 'cp-warnings-per-round: all checks passed' as result;

rollback;

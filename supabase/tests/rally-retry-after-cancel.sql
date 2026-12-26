-- Checks that repeating a Rally save gives the saved result back, but not once that result was cancelled. It creates its
-- own competition and team and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/rally-retry-after-cancel.sql
-- It returns "rally-retry-after-cancel: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  p uuid;
  request uuid := gen_random_uuid();
  first_id uuid;
  second_id uuid;
  u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-rally-retry@example.invalid', 'authenticated', 'authenticated');
  update public.profiles set role = 'lo' where id = u;
  insert into public.competitions (slug, name, type) values ('zz-rally-retry', 'Rally retry test', 'logic') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status)
  values (c, u, 'Rally retry', 'accepted') returning id into r;
  insert into public.rally_posts (competition_id, name) values (c, 'Post 1') returning id into p;
  insert into public.rally_post_assignments (post_id, lo_id) values (p, u);
  update public.rally_sessions set status = 'open' where competition_id = c;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  select result_id into first_id from public.rally_record_result(p, r, 'win', request);
  select result_id into second_id from public.rally_record_result(p, r, 'win', request);
  if first_id is distinct from second_id then
    raise exception 'FAILED: repeating a save gives the same result';
  end if;
  begin
    perform public.rally_record_result(p, r, 'lose', request);
    raise exception 'FAILED: repeating a save with another outcome is refused' using errcode = 'P0002';
  exception when unique_violation then
    null;
  end;
  update public.rally_sessions set status = 'closed' where competition_id = c;
  select result_id into second_id from public.rally_record_result(p, r, 'win', request);
  if first_id is distinct from second_id then
    raise exception 'FAILED: a save is still answered after the session closed';
  end if;
  update public.rally_sessions set status = 'open' where competition_id = c;

  update public.rally_results set voided_at = now() where id = first_id;
  begin
    perform public.rally_record_result(p, r, 'win', request);
    raise exception 'FAILED: repeating a cancelled save is refused' using errcode = 'P0002';
  exception when raise_exception then
    null;
  end;

  perform public.rally_record_result(p, r, 'lose', gen_random_uuid());
  if (select count(*) from public.rally_results where registration_id = r and voided_at is null) <> 1 then
    raise exception 'FAILED: a new scan saves normally' using errcode = 'P0002';
  end if;
end;
$$;

select 'rally-retry-after-cancel: all checks passed' as result;

rollback;

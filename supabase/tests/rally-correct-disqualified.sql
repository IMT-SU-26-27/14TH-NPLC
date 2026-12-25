-- Checks that an admin can correct a result of a disqualified Rally team, and that a new result stays refused. It creates
-- its own competition and team and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/rally-correct-disqualified.sql
-- It returns "rally-correct-disqualified: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  p1 uuid;
  p2 uuid;
  result uuid;
  u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-rally-test@example.invalid', 'authenticated', 'authenticated');
  update public.profiles set role = 'admin' where id = u;
  insert into public.competitions (slug, name, type) values ('zz-rally-test', 'Rally test', 'logic') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status)
  values (c, u, 'Rally test', 'accepted') returning id into r;
  insert into public.rally_posts (competition_id, name) values (c, 'Post 1') returning id into p1;
  insert into public.rally_posts (competition_id, name) values (c, 'Post 2') returning id into p2;
  insert into public.rally_results (registration_id, post_id, outcome, points, client_request_id, recorded_by)
  values (r, p1, 'win', 100, gen_random_uuid(), u) returning id into result;

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  update public.registrations set disqualified_at = now(), disqualification_reason = 'Test reason' where id = r;

  perform public.rally_admin_correct_result(result, 'lose', 'Wrong button');
  if (select outcome from public.rally_results where registration_id = r and voided_at is null) <> 'lose' then
    raise exception 'FAILED: the correction is saved';
  end if;

  begin
    insert into public.rally_results (registration_id, post_id, outcome, points, client_request_id, recorded_by)
    values (r, p2, 'win', 100, gen_random_uuid(), u);
  exception when insufficient_privilege then
    return;
  end;
  raise exception 'FAILED: a new result of a disqualified team is refused';
end;
$$;

select 'rally-correct-disqualified: all checks passed' as result;

rollback;

-- Checks that saving a problem keeps the results of earlier submissions and refuses an outdated form, that the finalists
-- can only be replaced after the preliminary ended, that a contest can start before its scheduled time, and that the
-- validator cannot be read through the API. It creates
-- its own competition and teams and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-admin-save.sql
-- It returns "cp-admin-save: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  p uuid;
  s uuid;
  r uuid[] := '{}';
  v_id uuid;
  u uuid;
  v_admin uuid := gen_random_uuid();
  v_problem jsonb;
  v_error text;
begin
  insert into public.competitions (slug, name, type)
  values ('zz-save-test', 'Save test', 'competitive_programming') returning id into c;
  for i in 1..3 loop
    u := gen_random_uuid();
    insert into auth.users (id, email, aud, role) values (u, 'zz-save-' || i || '@example.invalid', 'authenticated', 'authenticated');
    insert into public.registrations (competition_id, leader_id, team_name, status)
    values (c, u, 'Save test ' || i, 'accepted') returning id into v_id;
    insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn)
    values (v_id, c, u, true, 'Save test', 'zz-save-' || i || '@example.invalid', '081200000000', '990000000' || i);
    r := r || v_id;
  end loop;
  insert into auth.users (id, email, aud, role) values (v_admin, 'zz-save-admin@example.invalid', 'authenticated', 'authenticated');
  update public.profiles set role = 'admin' where id = v_admin;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- A problem with three tests and one judged submission.
  v_problem := jsonb_build_object('competition_id', c, 'level', 1, 'title', 'One', 'statement', 'One', 'points', 100);
  p := public.admin_save_problem(v_problem, '[{"input":"1","expected_output":"1","is_sample":true},{"input":"2","expected_output":"2"},{"input":"3","expected_output":"3"}]');
  insert into public.cp_sessions (competition_id, status, scheduled_start_at, duration_seconds)
  values (c, 'scheduled', now() + interval '7 days', 3600)
  on conflict (competition_id) do update set scheduled_start_at = excluded.scheduled_start_at, duration_seconds = excluded.duration_seconds;
  update public.cp_sessions set status = 'live' where competition_id = c;
  if (select scheduled_end_at from public.cp_sessions where competition_id = c) > now() + interval '1 day' then
    raise exception 'FAILED: a contest started early runs for its duration from now';
  end if;
  insert into public.cp_submissions (problem_id, registration_id, user_id, language, source_code, verdict, passed, total)
  select p, r[1], leader_id, 'cpp', 'x', 'accepted', 3, 3 from public.registrations where id = r[1] returning id into s;
  insert into public.cp_submission_results (submission_id, test_case_id, verdict)
  select s, id, 'accepted' from public.cp_test_cases where problem_id = p;

  -- Saving again: the last test is removed, the first keeps its saved input, and the results of the others stay.
  perform public.admin_save_problem(
    v_problem || jsonb_build_object('id', p, 'title', 'Two', 'updated_at', (select updated_at from public.cp_problems where id = p)),
    jsonb_build_array(
      jsonb_build_object('keep_id', (select id from public.cp_test_cases where problem_id = p and ordinal = 1), 'keep_input', true, 'expected_output', '1', 'is_sample', true),
      '{"input":"20","expected_output":"20"}'::jsonb));
  if (select string_agg(input, ',' order by ordinal) from public.cp_test_cases where problem_id = p) <> '1,20' then
    raise exception 'FAILED: the saved test cases';
  end if;
  if (select count(*) from public.cp_submission_results where submission_id = s) <> 2 then
    raise exception 'FAILED: results of an earlier submission were lost';
  end if;

  -- As the API role: the validator is saved but cannot be read, and every other column can.
  set local role authenticated;
  perform public.admin_save_problem(
    v_problem || jsonb_build_object('id', p, 'title', 'Two', 'validator_language', 'python', 'validator_code', 'input()'),
    '[{"input":"1","expected_output":"1","is_sample":true},{"input":"4","expected_output":"4"}]');
  begin
    perform validator_code from public.cp_problems where id = p;
    v_error := 'read';
  exception when insufficient_privilege then
    v_error := 'refused';
  end;
  reset role;
  if v_error <> 'refused' or (select validator_code from public.cp_problems where id = p) <> 'input()' then
    raise exception 'FAILED: the validator is saved and cannot be read through the API (got: %)', v_error;
  end if;
  select string_agg(column_name, ', ') into v_error from information_schema.columns
  where table_schema = 'public' and table_name = 'cp_problems' and column_name not like 'validator_%'
    and not has_column_privilege('authenticated', 'public.cp_problems', column_name, 'select');
  if v_error is not null then
    raise exception 'FAILED: columns the API cannot read: %', v_error;
  end if;

  begin
    perform public.admin_save_problem(v_problem || jsonb_build_object('id', p, 'title', 'Old', 'updated_at', '2020-01-01T00:00:00Z'), '[{"input":"9","expected_output":"9"}]');
    v_error := 'saved';
  exception when others then
    v_error := sqlerrm;
  end;
  if v_error not like 'This problem was changed%' or (select title from public.cp_problems where id = p) <> 'Two' then
    raise exception 'FAILED: an outdated form is refused (got: %)', v_error;
  end if;

  begin
    perform public.cp_save_finalists(c, r[1:2]);
    v_error := 'saved';
  exception when others then
    v_error := sqlerrm;
  end;
  if v_error not like 'The finalists can only be changed%' then
    raise exception 'FAILED: finalists cannot be saved during the contest (got: %)', v_error;
  end if;

  update public.cp_sessions set status = 'ended' where competition_id = c;
  perform public.cp_save_finalists(c, r[1:2]);
  perform public.cp_save_finalists(c, r[2:3]);
  if (select array_agg(registration_id order by registration_id) from public.cp_finalists where competition_id = c)
    <> (select array_agg(id order by id) from unnest(r[2:3]) as id) then
    raise exception 'FAILED: the second list replaces the first';
  end if;
  perform public.cp_save_finalists(c, '{}');
  if exists (select 1 from public.cp_finalists where competition_id = c) then
    raise exception 'FAILED: an empty list clears the finalists';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  begin
    perform public.cp_save_finalists(c, r);
    v_error := 'saved';
  exception when others then
    v_error := sqlerrm;
  end;
  if v_error not like 'Only an admin%' then
    raise exception 'FAILED: a participant cannot choose finalists (got: %)', v_error;
  end if;
end;
$$;

select 'cp-admin-save: all checks passed' as result;

rollback;

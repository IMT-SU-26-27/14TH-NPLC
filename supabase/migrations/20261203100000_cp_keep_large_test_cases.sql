-- Large test cases (Marco's input is ~10^6 characters, 3 Dec 2026). The problem form's request is capped at 1 MB, so
-- a saved value over 20 000 characters is not sent back when the problem is edited. A test case element may now carry
-- keep_id (the saved test case it comes from) with keep_input / keep_output: that value is copied from the saved row
-- instead of from the payload. Without these keys the function behaves exactly as before.

create or replace function public.admin_save_problem(p_problem jsonb, p_test_cases jsonb)
 returns uuid
 language plpgsql
 set search_path to ''
as $function$
declare
  v_id uuid := (p_problem ->> 'id')::uuid;
  v_old jsonb := '{}'::jsonb;
begin
  if not private.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_test_cases) <> 'array' or jsonb_array_length(p_test_cases) = 0 then
    raise exception 'A problem needs at least one test case' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.cp_problems (
      competition_id, round, level, difficulty, title, statement, input_format, output_format,
      constraints, time_limit_ms, memory_limit_kb, points, is_published
    )
    values (
      (p_problem ->> 'competition_id')::uuid,
      coalesce((p_problem ->> 'round')::public.cp_round, 'preliminary'),
      (p_problem ->> 'level')::smallint,
      coalesce((p_problem ->> 'difficulty')::public.cp_difficulty, 'easy'),
      p_problem ->> 'title',
      p_problem ->> 'statement',
      coalesce(p_problem ->> 'input_format', ''),
      coalesce(p_problem ->> 'output_format', ''),
      coalesce(p_problem ->> 'constraints', ''),
      coalesce((p_problem ->> 'time_limit_ms')::integer, 1000),
      coalesce((p_problem ->> 'memory_limit_kb')::integer, 262144),
      (p_problem ->> 'points')::integer,
      false
    )
    returning id into v_id;
  else
    update public.cp_problems set
      round = coalesce((p_problem ->> 'round')::public.cp_round, 'preliminary'),
      level = (p_problem ->> 'level')::smallint,
      difficulty = coalesce((p_problem ->> 'difficulty')::public.cp_difficulty, 'easy'),
      title = p_problem ->> 'title',
      statement = p_problem ->> 'statement',
      input_format = coalesce(p_problem ->> 'input_format', ''),
      output_format = coalesce(p_problem ->> 'output_format', ''),
      constraints = coalesce(p_problem ->> 'constraints', ''),
      time_limit_ms = coalesce((p_problem ->> 'time_limit_ms')::integer, 1000),
      memory_limit_kb = coalesce((p_problem ->> 'memory_limit_kb')::integer, 262144),
      points = (p_problem ->> 'points')::integer,
      is_published = false
    where id = v_id;
    if not found then
      raise exception 'Problem % not found', v_id using errcode = 'P0002';
    end if;
    -- The saved values, by test case id, before they are replaced.
    select coalesce(jsonb_object_agg(tc.id::text, jsonb_build_object('input', tc.input, 'expected_output', tc.expected_output)), '{}'::jsonb)
    into v_old
    from public.cp_test_cases tc
    where tc.problem_id = v_id;
    delete from public.cp_test_cases where problem_id = v_id;
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_test_cases) as t(value)
    where (coalesce((t.value ->> 'keep_input')::boolean, false) or coalesce((t.value ->> 'keep_output')::boolean, false))
      and not v_old ? coalesce(t.value ->> 'keep_id', '')
  ) then
    raise exception 'A test case to keep was not found; reload the problem' using errcode = 'P0002';
  end if;

  insert into public.cp_test_cases (problem_id, ordinal, input, expected_output, is_sample)
  select
    v_id,
    t.ordinality::smallint,
    case when coalesce((t.value ->> 'keep_input')::boolean, false)
      then v_old -> (t.value ->> 'keep_id') ->> 'input'
      else coalesce(t.value ->> 'input', '') end,
    case when coalesce((t.value ->> 'keep_output')::boolean, false)
      then v_old -> (t.value ->> 'keep_id') ->> 'expected_output'
      else t.value ->> 'expected_output' end,
    coalesce((t.value ->> 'is_sample')::boolean, false)
  from jsonb_array_elements(p_test_cases) with ordinality as t;

  update public.cp_problems
  set is_published = coalesce((p_problem ->> 'is_published')::boolean, false)
  where id = v_id;

  return v_id;
end;
$function$;

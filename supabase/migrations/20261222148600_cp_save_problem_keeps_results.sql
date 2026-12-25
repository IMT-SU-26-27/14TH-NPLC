-- Saving a problem deleted its test cases and added them again, and the result of every earlier submission on each test
-- went with them: fixing a typo during the contest removed the record an admin needs when a team protests. Test cases
-- are now updated in place. Two admins saving the same problem at the same moment were also both told "saved" while one
-- edit was lost; the second one is now refused.
create or replace function public.admin_save_problem(p_problem jsonb, p_test_cases jsonb)
 returns uuid
 language plpgsql
 set search_path to ''
as $function$
declare
  v_id uuid := (p_problem ->> 'id')::uuid;
  v_old jsonb := '{}'::jsonb;
  v_validator_lang public.cp_language := nullif(p_problem ->> 'validator_language', '')::public.cp_language;
  v_validator_code text := coalesce(p_problem ->> 'validator_code', '');
  v_max_code_bytes integer := nullif(p_problem ->> 'max_code_bytes', '')::integer;
  v_forbidden_patterns text[] := coalesce(
    (select array_agg(elem) from jsonb_array_elements_text(coalesce(p_problem -> 'forbidden_patterns', '[]'::jsonb)) as elem),
    '{}'::text[]
  );
  v_time_limits_ms jsonb := p_problem -> 'time_limits_ms';
  v_memory_limits_kb jsonb := p_problem -> 'memory_limits_kb';
  v_time_limit_ms integer := coalesce((v_time_limits_ms ->> 'cpp')::integer, (p_problem ->> 'time_limit_ms')::integer, 1000);
  v_memory_limit_kb integer := coalesce((v_memory_limits_kb ->> 'cpp')::integer, (p_problem ->> 'memory_limit_kb')::integer, 262144);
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
      constraints, time_limit_ms, memory_limit_kb, time_limits_ms, memory_limits_kb, points, is_published,
      title_en, statement_en, input_format_en, output_format_en, constraints_en,
      validator_language, validator_code, max_code_bytes, forbidden_patterns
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
      v_time_limit_ms,
      v_memory_limit_kb,
      v_time_limits_ms,
      v_memory_limits_kb,
      (p_problem ->> 'points')::integer,
      false,
      coalesce(p_problem ->> 'title_en', ''),
      coalesce(p_problem ->> 'statement_en', ''),
      coalesce(p_problem ->> 'input_format_en', ''),
      coalesce(p_problem ->> 'output_format_en', ''),
      coalesce(p_problem ->> 'constraints_en', ''),
      v_validator_lang,
      v_validator_code,
      v_max_code_bytes,
      v_forbidden_patterns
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
      time_limit_ms = v_time_limit_ms,
      memory_limit_kb = v_memory_limit_kb,
      time_limits_ms = v_time_limits_ms,
      memory_limits_kb = v_memory_limits_kb,
      points = (p_problem ->> 'points')::integer,
      title_en = coalesce(p_problem ->> 'title_en', title_en),
      statement_en = coalesce(p_problem ->> 'statement_en', statement_en),
      input_format_en = coalesce(p_problem ->> 'input_format_en', input_format_en),
      output_format_en = coalesce(p_problem ->> 'output_format_en', output_format_en),
      constraints_en = coalesce(p_problem ->> 'constraints_en', constraints_en),
      validator_language = v_validator_lang,
      validator_code = v_validator_code,
      max_code_bytes = v_max_code_bytes,
      forbidden_patterns = v_forbidden_patterns,
      is_published = false
    -- Checked in the update itself: two admins who save at the same moment cannot both pass.
    where id = v_id and (p_problem ->> 'updated_at' is null or updated_at = (p_problem ->> 'updated_at')::timestamptz);
    if not found then
      raise exception 'This problem was changed or deleted by another admin' using errcode = 'P0002';
    end if;
    -- The saved values, by test case id, before they are replaced.
    select coalesce(jsonb_object_agg(tc.id::text, jsonb_build_object('input', tc.input, 'expected_output', tc.expected_output)), '{}'::jsonb)
    into v_old
    from public.cp_test_cases tc
    where tc.problem_id = v_id;
    delete from public.cp_test_cases where problem_id = v_id and ordinal > jsonb_array_length(p_test_cases);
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
  from jsonb_array_elements(p_test_cases) with ordinality as t
  on conflict (problem_id, ordinal) do update
  set input = excluded.input, expected_output = excluded.expected_output, is_sample = excluded.is_sample;

  update public.cp_problems
  set is_published = coalesce((p_problem ->> 'is_published')::boolean, false)
  where id = v_id;

  return v_id;
end;
$function$;

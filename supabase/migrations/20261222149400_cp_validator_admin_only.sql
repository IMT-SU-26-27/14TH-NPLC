-- The input validator of a problem is only used on the admin form, so it leaves the columns the API can read, like
-- competitions.wa_group_url. The server reads it for the admin form with the service role. Saving it is unchanged.
-- Column privileges: a new column of cp_problems needs its own grant.
revoke select on table public.cp_problems from anon, authenticated;
grant select (
  id, competition_id, round, level, difficulty, title, statement, input_format, output_format, constraints,
  title_en, statement_en, input_format_en, output_format_en, constraints_en,
  time_limit_ms, memory_limit_kb, time_limits_ms, memory_limits_kb, max_code_bytes, forbidden_patterns,
  points, is_published, created_at, updated_at
) on table public.cp_problems to authenticated;

-- Two submissions of one team saved at the same moment could both read "best score so far: 0" and both add the full
-- points (200 on a 100-point problem). The judge queue frees the team's slot just before the submission is saved, so it
-- does not rule this out. The team's row is now locked before the score is worked out, so the second one waits for the
-- first and sees its result.
create or replace function private.cp_submissions_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The same lock as cp_refresh_score, taken earlier.
  perform 1 from public.registrations where id = new.registration_id for no key update;
  select p.already_solved, p.score into new.already_solved, new.score
  from private.cp_submission_points(new.problem_id, new.registration_id, new.verdict, new.passed, new.total) p;
  return new;
end;
$$;

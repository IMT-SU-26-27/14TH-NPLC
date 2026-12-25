-- An admin can correct a Rally result of a disqualified team again (22 Dec 2026). A correction voids the old row and adds
-- a new one, and this trigger refused every new row of a disqualified team. New results from the posts stay refused.
create or replace function private.rally_results_block_disqualified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.corrected_by is null and private.is_disqualified(new.registration_id) then
    raise exception 'This team has been disqualified' using errcode = '42501';
  end if;
  return new;
end;
$$;

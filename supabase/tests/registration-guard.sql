-- Checks that a team leader cannot change the registration date, and that the history says "Payment
-- proof submitted" only when a proof was sent. It creates its own competition and team and rolls everything back, so it
-- is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/registration-guard.sql
-- It returns "registration-guard: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  u uuid := gen_random_uuid();
  a uuid := gen_random_uuid();
  v_error text := 'saved';
begin
  insert into auth.users (id, email, aud, role) values
    (u, 'zz-guard@example.invalid', 'authenticated', 'authenticated'),
    (a, 'zz-guard-admin@example.invalid', 'authenticated', 'authenticated');
  update public.profiles set role = 'admin' where id = a;
  insert into public.competitions (slug, name, type) values ('zz-guard', 'Guard test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status, rejection_reason, payment_proof_public_id)
  values (c, u, 'Guard test', 'rejected', 'Blurry', 'old') returning id into r;
  insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn)
  values (r, c, u, true, 'Guard test', 'zz-guard@example.invalid', '081200000000', '9900000071');

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.registrations set created_at = '2026-11-20' where id = r;
  exception when others then
    v_error := sqlerrm;
  end;
  if v_error <> 'You cannot change these fields' then
    raise exception 'FAILED: a leader cannot change the registration date (got: %)', v_error;
  end if;
  update public.registrations set status = 'under_review', payment_proof_public_id = 'new' where id = r;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  update public.registrations set status = 'rejected', rejection_reason = 'Wrong amount' where id = r;
  update public.registrations set status = 'under_review' where id = r;
  if (select count(*) from public.registration_events where registration_id = r and note = 'Payment proof submitted') <> 1 then
    raise exception 'FAILED: only a sent proof is recorded as one';
  end if;
end;
$$;

select 'registration-guard: all checks passed' as result;

rollback;

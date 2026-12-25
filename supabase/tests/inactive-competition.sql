-- A team keeps seeing its competition after an admin switches it off; everyone else does not.
-- Changes nothing: it ends in a rollback.
begin;

do $$
declare c uuid; r uuid; u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); n int; k int;
begin
  insert into auth.users(id,email,raw_user_meta_data,aud,role) values (u,'zz-in-u@example.invalid','{"full_name":"ZZ"}','authenticated','authenticated'),(v,'zz-in-v@example.invalid','{"full_name":"ZZ"}','authenticated','authenticated');
  insert into public.competitions(slug,name,type,is_active) values ('zz-in','ZZ','competitive_programming',false) returning id into c;
  insert into public.registrations(competition_id,leader_id,team_name) values (c,u,'ZZ') returning id into r;
  insert into public.registration_members(registration_id,competition_id,user_id,is_leader,full_name,email,phone,nisn) values (r,c,u,true,'ZZ','zz-in-u@example.invalid','081200000000','9999999971');
  perform set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true);
  set local role authenticated; select count(id) into n from public.competitions where id=c; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub',v,'role','authenticated')::text, true);
  set local role authenticated; select count(id) into k from public.competitions where id=c; reset role;
  assert n = 1, 'a member must see their own inactive competition';
  assert k = 0, 'others must not see an inactive competition';
end $$;
select 'inactive-competition: all checks passed' as result;
rollback;

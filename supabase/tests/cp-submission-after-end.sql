-- Checks which submissions are still saved after a contest ended (by itself or by an admin), and that
-- cp_submissions_being_judged counts exactly those that still wait for or use Judge0. It creates its own competition and
-- team and rolls everything back, so it is safe on DEV (never on production):
--   pnpm sb db query --linked -f supabase/tests/cp-submission-after-end.sql
-- It returns "cp-submission-after-end: all checks passed" or stops at the first failed check.

begin;

do $$
declare
  c uuid;
  r uuid;
  p uuid;
  u uuid := gen_random_uuid();
  q1 uuid;
  q2 uuid;
  v_max integer;
begin
  insert into auth.users (id, email, aud, role) values (u, 'zz-end-test@example.invalid', 'authenticated', 'authenticated');
  insert into public.competitions (slug, name, type)
  values ('zz-end-test', 'End test', 'competitive_programming') returning id into c;
  insert into public.registrations (competition_id, leader_id, team_name, status)
  values (c, u, 'End test', 'accepted') returning id into r;
  insert into public.registration_members (registration_id, competition_id, user_id, is_leader, full_name, email, phone, nisn)
  values (r, c, u, true, 'End test', 'zz-end-test@example.invalid', '081200000000', '9900000000');
  insert into public.cp_problems (competition_id, level, title, statement, points)
  values (c, 1, 'One', 'One', 100) returning id into p;
  insert into public.cp_sessions (competition_id, status) values (c, 'live') on conflict (competition_id) do update set status = 'live';

  -- pg_temp.send: saves a submission sent at p_at and compares the answer ('saved' or the start of the error).
  create function pg_temp.send(p_problem uuid, p_registration uuid, p_user uuid, p_at timestamptz, p_expected text, p_what text)
  returns void language plpgsql as $f$
  declare
    v_answer text := 'saved';
  begin
    begin
      insert into public.cp_submissions (problem_id, registration_id, user_id, language, source_code, verdict, passed, total, created_at)
      values (p_problem, p_registration, p_user, 'cpp', 'x', 'accepted', 1, 1, p_at);
    exception when others then
      v_answer := sqlerrm;
    end;
    if v_answer not like p_expected || '%' then
      raise exception 'FAILED: % (got: %)', p_what, v_answer;
    end if;
  end;
  $f$;

  update public.cp_sessions set scheduled_end_at = now() + interval '1 hour' where competition_id = c;
  perform pg_temp.send(p, r, u, now(), 'saved', 'live');

  update public.cp_sessions set status = 'ended' where competition_id = c;
  update public.cp_sessions set ended_at = now() - interval '5 minutes' where competition_id = c;
  perform pg_temp.send(p, r, u, now() - interval '6 minutes', 'saved', 'ended early: sent before that');
  perform pg_temp.send(p, r, u, now() - interval '4 minutes', 'The contest time is over', 'ended early: sent after that');
  update public.cp_sessions set ended_at = now() - interval '16 minutes' where competition_id = c;
  perform pg_temp.send(p, r, u, now() - interval '17 minutes', 'The contest time is over', 'ended early: saved over 15 minutes later');

  update public.cp_sessions
  set scheduled_end_at = now() - interval '5 minutes', ended_at = now() - interval '1 minute' where competition_id = c;
  perform pg_temp.send(p, r, u, now() - interval '6 minutes', 'saved', 'ended by itself: sent before the end');
  perform pg_temp.send(p, r, u, now() - interval '3 minutes', 'The contest time is over', 'ended by itself: sent before the status changed');

  update public.cp_sessions set scheduled_end_at = null, ended_at = now() - interval '5 minutes' where competition_id = c;
  perform pg_temp.send(p, r, u, now() - interval '6 minutes', 'saved', 'no end time: sent before the admin ended it');
  perform pg_temp.send(p, r, u, now(), 'The contest time is over', 'no end time: sent after the admin ended it');

  update public.cp_sessions set status = 'scheduled' where competition_id = c;
  perform pg_temp.send(p, r, u, now(), 'The contest is not running', 'not started');

  insert into public.cp_judge_queue (registration_id, kind, seen_at, started_at, lease_until) values
    (r, 'submit', now(), null, null),                                                        -- waiting
    (r, 'submit', now() - interval '2 minutes', now(), now() + interval '1 minute'),         -- judging, silent meanwhile
    (r, 'submit', now() - interval '31 seconds', null, null),                                -- crashed while waiting
    (r, 'run', now(), null, null),
    (null, 'run', now(), null, null);
  if public.cp_submissions_being_judged(c) <> 2 then
    raise exception 'FAILED: one waiting and one judging submission (got %)', public.cp_submissions_being_judged(c);
  end if;
  update public.cp_judge_queue set lease_until = now() - interval '1 second' where registration_id = r and started_at is not null;
  if public.cp_submissions_being_judged(c) <> 1 then
    raise exception 'FAILED: a judging row whose lease ran out does not count';
  end if;

  -- The answer that gave the slot was lost: asking again still says "your turn", and the next request still waits.
  delete from public.cp_judge_queue where registration_id = r or registration_id is null;
  insert into public.cp_judge_queue (kind, arrived_at) values ('run', '2000-01-01') returning id into q1;
  insert into public.cp_judge_queue (kind, arrived_at) values ('run', '2000-01-02') returning id into q2;
  v_max := (select count(*) + 1 from public.cp_judge_queue where started_at is not null);
  if (public.cp_take_judge_slot(q1, v_max, 60), public.cp_take_judge_slot(q1, v_max, 60), public.cp_take_judge_slot(q2, v_max, 60)) <> (0, 0, 1) then
    raise exception 'FAILED: a request that has its slot gets 0 again, the next one waits';
  end if;
end;
$$;

select 'cp-submission-after-end: all checks passed' as result;

rollback;

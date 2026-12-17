-- Rate limit on Judge0 per team (load test, 9 Dec 2026: 700 parallel requests from one account took the server
-- down). "Run" had no limit at all, and the submission cooldown was checked before judging but enforced only on
-- insert, after judging, so parallel submits all reached Judge0. A team now claims a slot before any judging:
-- one Run per RUN window and one Submit per cooldown, claimed atomically so parallel requests cannot share it.

create table public.cp_judge_claims (
  registration_id uuid not null references public.registrations (id) on delete cascade,
  kind text not null check (kind in ('run', 'submit')),
  claimed_at timestamptz not null default now(),
  primary key (registration_id, kind)
);

alter table public.cp_judge_claims enable row level security;
-- No policies: only the server (service role) reads or writes it.
grant all on table public.cp_judge_claims to service_role;

-- True when the team may judge now (and records the claim); false while the last claim is younger than p_seconds.
-- The upsert locks the row, so of many parallel calls exactly one gets true.
create function public.cp_claim_judge(p_registration_id uuid, p_kind text, p_seconds integer)
returns boolean
language sql
volatile
security invoker
set search_path = ''
as $$
  insert into public.cp_judge_claims as c (registration_id, kind, claimed_at)
  values (p_registration_id, p_kind, now())
  on conflict (registration_id, kind) do update
    set claimed_at = excluded.claimed_at
    where c.claimed_at <= now() - make_interval(secs => p_seconds)
  returning true;
$$;

revoke all on function public.cp_claim_judge(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.cp_claim_judge(uuid, text, integer) to service_role;

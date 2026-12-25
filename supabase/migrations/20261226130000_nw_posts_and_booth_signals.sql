-- Nusantara War: a team is never stuck at a post, and booth screens hear at once that a booth opened or closed.

-- A post that was switched off takes no new team (nw_pos_claim), but the team at it can still be saved, released and corrected.
create or replace function private.nw_assert_post(p_post_id uuid)
returns public.rally_posts
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_post public.rally_posts;
begin
  if not (private.is_admin() or private.is_lo_of_post(p_post_id)) then
    raise exception 'You are not assigned to this post' using errcode = '42501';
  end if;
  select p.* into v_post from public.rally_posts p join public.nw_game g on g.competition_id = p.competition_id
  where p.id = p_post_id and g.id = 1;
  if not found then
    perform private.nw_fail('post_not_found');
  end if;
  return v_post;
end;
$$;

-- The check moved here from nw_assert_post.
create or replace function public.nw_pos_claim(p_post_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post public.rally_posts := private.nw_assert_post(p_post_id);
  v_reg uuid := private.nw_find_team(p_code);
  v_other text;
begin
  if not v_post.is_active then
    perform private.nw_fail('post_inactive');
  end if;
  perform private.nw_begin(null, 'pos.claim', v_reg, jsonb_build_object('post_id', p_post_id));
  perform private.nw_expire_slots();
  select p.name into v_other from public.nw_pos_slots s join public.rally_posts p on p.id = s.post_id
  where s.registration_id = v_reg and s.post_id <> p_post_id;
  if v_other is not null then
    perform private.nw_fail('team_busy', jsonb_build_object('post', v_other));
  end if;
  if not exists (select 1 from public.nw_pos_slots where registration_id = v_reg)
     and (select count(*) from public.nw_pos_slots where post_id = p_post_id) >= 2 then
    perform private.nw_fail('slots_full');
  end if;
  insert into public.nw_pos_slots (registration_id, post_id, claimed_by) values (v_reg, v_post.id, (select auth.uid()))
  on conflict (registration_id) do nothing;
  return private.nw_finish(private.nw_team_label(v_reg) || jsonb_build_object('registration_id', v_reg));
end;
$$;

-- Signals the open booth screens.
create or replace function public.nw_set_booth(p_booth public.nw_booth, p_round smallint, p_open boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'booth.set', null, jsonb_build_object('booth', p_booth, 'round', p_round, 'open', p_open));
  insert into public.nw_booth_rounds (booth, round, is_open) values (p_booth, p_round, p_open)
  on conflict (booth, round) do update set is_open = excluded.is_open;
  perform private.nw_touch('game');
  return private.nw_finish();
end;
$$;

-- The slot time out starts again after a pause.
create or replace function public.nw_resume_round()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.nw_rounds;
begin
  perform private.nw_assert_admin();
  perform private.nw_begin(null, 'round.resume', null, '{}');
  r := private.nw_current_round();
  if r.status is distinct from 'paused' then
    perform private.nw_fail('round_not_paused');
  end if;
  -- Teams at a post keep their slot: the time out doesn't count the pause.
  update public.nw_pos_slots set claimed_at = claimed_at + (now() - (select max(claimed_at) from public.nw_pos_slots)) where true;
  update public.nw_rounds set clock_anchor = now(), status = 'running' where number = r.number;
  return private.nw_finish(jsonb_build_object('round', r.number));
end;
$$;

-- A post's rewards and explanation are for its own staff. LOs also see their posts that are switched off.
drop policy "rally_posts: read active or admin" on public.rally_posts;
create policy "rally_posts: own post or admin" on public.rally_posts
  for select to authenticated
  using ((select private.is_admin()) or private.is_lo_of_post(id));

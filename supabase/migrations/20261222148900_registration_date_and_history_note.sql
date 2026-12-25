-- created_at is set by the database, so it joins the fields a team leader cannot change.
CREATE OR REPLACE FUNCTION private.registrations_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if old.status = 'rejected' and new.status <> 'rejected' then
    perform private.assert_team_quota(new.competition_id, new.id);
  end if;

  if private.is_trusted() or private.is_admin() then
    if new.status is distinct from old.status then
      if new.status = 'accepted' then
        perform private.assert_team_valid(new.id, true);
      end if;
      if new.status in ('accepted', 'rejected') then
        new.reviewed_by := (select auth.uid());
        new.reviewed_at := now();
      end if;
      if new.status <> 'rejected' then
        new.rejection_reason := null;
      end if;
    end if;
    return new;
  end if;

  -- Team leader: can only send a new payment proof after a rejection. The team name is fixed.
  if new.team_name <> old.team_name then
    raise exception 'The team name cannot be changed' using errcode = '42501';
  end if;

  if new.competition_id <> old.competition_id
     or new.leader_id <> old.leader_id
     or new.referral_code <> old.referral_code
     or new.rally_qr_token <> old.rally_qr_token
     or new.school is distinct from old.school
     or new.line_id is distinct from old.line_id
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.payment_submitted_at is distinct from old.payment_submitted_at
     or new.created_at is distinct from old.created_at then
    raise exception 'You cannot change these fields' using errcode = '42501';
  end if;

  if new.status is distinct from old.status
     or new.payment_proof_public_id is distinct from old.payment_proof_public_id
     or new.payment_proof_format is distinct from old.payment_proof_format then
    if old.status not in ('pending_payment', 'rejected') then
      raise exception 'This registration can no longer be edited' using errcode = '42501';
    end if;
    if new.status <> 'under_review' then
      raise exception 'Only an admin can accept or reject a registration' using errcode = '42501';
    end if;
    if new.payment_proof_public_id is null then
      raise exception 'Upload the payment proof before submitting' using errcode = 'P0001';
    end if;
    perform private.assert_team_valid(new.id, false);
    new.payment_submitted_at := now();
    new.rejection_reason := null;
  elsif new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'You cannot change the rejection reason' using errcode = '42501';
  end if;

  return new;
end;
$function$;

-- An admin putting a team back to "under review" was written in the history as "Payment proof submitted".
CREATE OR REPLACE FUNCTION private.log_registration_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.registration_events (registration_id, status, note, actor_id)
    values (
      new.id,
      new.status,
      case
        when tg_op = 'INSERT' and new.status = 'under_review' then 'Registration created with payment proof'
        when tg_op = 'INSERT' then 'Registration created'
        when new.status = 'under_review' and new.payment_submitted_at is distinct from old.payment_submitted_at then 'Payment proof submitted'
        when new.status = 'accepted' then 'Registration accepted'
        when new.status = 'rejected' then new.rejection_reason
        else null
      end,
      (select auth.uid())
    );
  end if;
  return null;
end;
$function$;

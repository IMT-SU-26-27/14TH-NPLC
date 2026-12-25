-- Switching a competition off is meant to hide it from the registration page (the admin form says so), but it also hid it
-- from the teams already in it: their dashboard then said they had no team. Members keep reading their own competition.
alter policy "competitions: authenticated read active or admin" on public.competitions
  using (
    is_active
    or (select private.is_admin())
    or id in (select m.competition_id from public.registration_members m where m.user_id = (select auth.uid()))
  );

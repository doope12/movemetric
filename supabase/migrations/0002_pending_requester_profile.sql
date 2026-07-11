-- Coaches need to see the name of a user who sent them a pending request,
-- not just users they've already accepted. Without this, the pending-requests
-- panel on the coach dashboard gets a null profile embed and crashes.

create policy "profiles coach views pending requester" on public.profiles for select
  using (exists (
    select 1 from public.coach_links l
    where l.user_id = profiles.id and l.coach_id = auth.uid() and l.status = 'pending'
  ));
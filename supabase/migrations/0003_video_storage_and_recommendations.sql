-- Workout video storage: a private bucket, keyed by {user_id}/{workout_id}.ext.
-- Owners can read/write their own videos; a coach can read videos of any user
-- they have an accepted coach_links row with.

insert into storage.buckets (id, name, public)
values ('workout-videos', 'workout-videos', false)
on conflict (id) do nothing;

create policy "workout videos owner insert" on storage.objects for insert
  with check (
    bucket_id = 'workout-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "workout videos owner select" on storage.objects for select
  using (
    bucket_id = 'workout-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "workout videos owner delete" on storage.objects for delete
  using (
    bucket_id = 'workout-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "workout videos coach select" on storage.objects for select
  using (
    bucket_id = 'workout-videos'
    and exists (
      select 1 from public.coach_links l
      where l.coach_id = auth.uid()
        and l.user_id::text = (storage.foldername(name))[1]
        and l.status = 'accepted'
    )
  );

-- ---------- Coach-assigned supplement/food recommendations ----------

create table public.coach_recommendations (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  note text,
  link text,
  created_at timestamptz not null default now()
);

alter table public.coach_recommendations enable row level security;

create policy "recs coach writes" on public.coach_recommendations for insert
  with check (coach_id = auth.uid() and exists (
    select 1 from public.coach_links l
    where l.coach_id = auth.uid() and l.user_id = coach_recommendations.user_id and l.status = 'accepted'
  ));
create policy "recs coach reads own" on public.coach_recommendations for select
  using (coach_id = auth.uid());
create policy "recs user reads own" on public.coach_recommendations for select
  using (user_id = auth.uid());
create policy "recs coach deletes own" on public.coach_recommendations for delete
  using (coach_id = auth.uid());
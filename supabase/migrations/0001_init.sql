-- MotionIQ initial schema: real accounts, coach/user roles, coach<->user linking.
-- Run this once in the Supabase SQL editor for a fresh project.

-- ---------- Tables ----------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('user','coach')),
  full_name text not null default 'Athlete',
  avatar_url text,
  age int,
  gender text,
  height_cm numeric,
  weight_kg numeric,
  fitness_level text check (fitness_level in ('Beginner','Intermediate','Advanced')),
  experience text,
  gym_access boolean not null default false,
  home_equipment text[] not null default '{}',
  primary_goal text,
  coach_bio text,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id text not null,
  exercise_name text not null,
  reps int not null default 0,
  form_issues int not null default 0,
  max_angle numeric,
  avg_angle numeric,
  duration int,
  form_score int,
  balance_index numeric,
  fatigue_events int not null default 0,
  calories numeric,
  muscle_groups text[] not null default '{}',
  angle_history numeric[] not null default '{}',
  error_timestamps numeric[] not null default '{}',
  error_messages text[] not null default '{}',
  recording_url text,
  created_at timestamptz not null default now()
);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  energy int,
  sleep_hours numeric,
  soreness int,
  duration_min int,
  goal_today text,
  created_at timestamptz not null default now()
);

create table public.weight_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  weight_kg numeric not null,
  unique (user_id, date)
);

create table public.coach_links (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','unlinked')),
  requested_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (coach_id, user_id)
);
-- at most one ACCEPTED coach per user at a time
create unique index one_active_coach_per_user on public.coach_links (user_id) where status = 'accepted';

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id text not null,
  exercise_name text not null,
  sets int,
  rep_count int,
  frequency text,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.coach_notes (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  note text not null,
  flagged boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- New-user trigger (creates profile row, sets role from signup metadata) ----------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'user'),
    coalesce(new.raw_user_meta_data->>'full_name', 'Athlete')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- role is set once at signup and is otherwise immutable
create or replace function public.prevent_role_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.role <> old.role then
    raise exception 'role cannot be changed after signup';
  end if;
  return new;
end;
$$;

create trigger profiles_role_immutable
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- ---------- RLS ----------

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.check_ins enable row level security;
alter table public.weight_log enable row level security;
alter table public.coach_links enable row level security;
alter table public.plans enable row level security;
alter table public.coach_notes enable row level security;

-- profiles: self, the public coach directory, and coaches viewing their linked users
create policy "profiles self select" on public.profiles for select
  using (id = auth.uid());
create policy "profiles coach directory" on public.profiles for select
  using (role = 'coach');
create policy "profiles coach views linked user" on public.profiles for select
  using (exists (
    select 1 from public.coach_links l
    where l.user_id = profiles.id and l.coach_id = auth.uid() and l.status = 'accepted'
  ));
create policy "profiles self insert" on public.profiles for insert
  with check (id = auth.uid());
create policy "profiles self update" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
  -- role immutability is enforced by the trigger above, not by this policy

-- workouts / check_ins / weight_log: owner full access, linked coach can read
create policy "workouts owner all" on public.workouts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "workouts coach read" on public.workouts for select
  using (exists (
    select 1 from public.coach_links l
    where l.user_id = workouts.user_id and l.coach_id = auth.uid() and l.status = 'accepted'
  ));

create policy "checkins owner all" on public.check_ins for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "weightlog owner all" on public.weight_log for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- coach_links: user creates requests; either party reads their own rows;
-- coach accepts/declines; either party can unlink an accepted row; user can re-request after a decline
create policy "links user insert" on public.coach_links for insert
  with check (user_id = auth.uid() and status = 'pending');
create policy "links parties select" on public.coach_links for select
  using (user_id = auth.uid() or coach_id = auth.uid());
create policy "links coach responds" on public.coach_links for update
  using (coach_id = auth.uid() and status = 'pending')
  with check (coach_id = auth.uid() and status in ('accepted','declined') and user_id = coach_links.user_id);
create policy "links either party unlinks" on public.coach_links for update
  using ((coach_id = auth.uid() or user_id = auth.uid()) and status = 'accepted')
  with check (status = 'unlinked' and user_id = coach_links.user_id and coach_id = coach_links.coach_id);
create policy "links user re-requests after decline" on public.coach_links for update
  using (user_id = auth.uid() and status in ('declined','unlinked'))
  with check (status = 'pending' and user_id = coach_links.user_id and coach_id = coach_links.coach_id);

-- plans / coach_notes: coach acts only within an accepted link; user reads their own
create policy "plans coach writes" on public.plans for insert
  with check (coach_id = auth.uid() and exists (
    select 1 from public.coach_links l
    where l.coach_id = auth.uid() and l.user_id = plans.user_id and l.status = 'accepted'
  ));
create policy "plans coach reads own" on public.plans for select
  using (coach_id = auth.uid());
create policy "plans user reads own" on public.plans for select
  using (user_id = auth.uid());
create policy "plans coach updates own" on public.plans for update
  using (coach_id = auth.uid()) with check (coach_id = auth.uid());

create policy "notes coach writes" on public.coach_notes for insert
  with check (coach_id = auth.uid() and exists (
    select 1 from public.coach_links l
    where l.coach_id = auth.uid() and l.user_id = coach_notes.user_id and l.status = 'accepted'
  ));
create policy "notes coach reads own" on public.coach_notes for select
  using (coach_id = auth.uid());
create policy "notes user reads own" on public.coach_notes for select
  using (user_id = auth.uid());

-- ---------- Public stats RPC for the Landing page ----------

create or replace function public.get_public_stats()
returns table (total_users bigint, total_workouts bigint)
language sql
security definer
set search_path = public, pg_temp
as $$
  select
    (select count(*) from public.profiles where role = 'user'),
    (select count(*) from public.workouts);
$$;

grant execute on function public.get_public_stats() to anon, authenticated;

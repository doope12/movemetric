-- Cleanup script: drops everything 0001_init.sql creates, so it can be re-run
-- cleanly. Safe to run only on a fresh project with no real data.

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists profiles_role_immutable on public.profiles;

drop function if exists public.handle_new_user();
drop function if exists public.prevent_role_change();
drop function if exists public.get_public_stats();

drop table if exists public.coach_notes cascade;
drop table if exists public.plans cascade;
drop table if exists public.coach_links cascade;
drop table if exists public.weight_log cascade;
drop table if exists public.check_ins cascade;
drop table if exists public.workouts cascade;
drop table if exists public.profiles cascade;
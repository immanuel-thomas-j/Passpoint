-- ============================================================================
-- PASSPOINT — MIGRATION 002: Unified Profile Fields & Self-Registration Policy
-- Run this in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Add phone, department, section, and profile_completed columns to public.profiles
alter table public.profiles
  add column if not exists phone text,
  add column if not exists department text default 'Computer Science',
  add column if not exists section text,
  add column if not exists profile_completed boolean not null default false;

-- 2. Update signup trigger to persist profile fields from auth metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (
    id, email, full_name, phone, student_id, department, section, role, profile_completed
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    upper(new.raw_user_meta_data->>'student_id'),
    coalesce(new.raw_user_meta_data->>'department', 'Computer Science'),
    upper(new.raw_user_meta_data->>'section'),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'student'::user_role),
    coalesce(new.raw_user_meta_data->>'student_id', '') <> ''
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = coalesce(excluded.phone, public.profiles.phone),
    student_id = coalesce(excluded.student_id, public.profiles.student_id),
    department = coalesce(excluded.department, public.profiles.department),
    section = coalesce(excluded.section, public.profiles.section),
    updated_at = now();
  return new;
end;
$$;

-- 3. Allow users to upsert their own profile row
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (id = auth.uid());

-- 4. Allow students to issue a pass strictly for their own email
drop policy if exists "Students can self-register own pass" on public.passes;
create policy "Students can self-register own pass" on public.passes
  for insert with check (
    auth.uid() is not null
    and lower(student_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

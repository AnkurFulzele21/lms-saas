-- ============================================================================
-- Migration 0002: Fix Table Grants for anon/authenticated & Backfill Profiles
-- Run this ONCE in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Grant schema & table permissions (fixes 42501 "permission denied for table ...")
grant usage on schema public to anon, authenticated;

grant select on public.academies, public.courses, public.modules, public.lessons to anon;

grant select, insert, update, delete on
  public.profiles,
  public.academies,
  public.courses,
  public.modules,
  public.lessons,
  public.enrollments,
  public.lesson_progress
to authenticated;

grant all on all sequences in schema public to authenticated;

-- Reload PostgREST schema & permissions cache immediately
notify pgrst, 'reload schema';

-- 2. Allow authenticated users to insert their own profile row if needed
drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- 3. Backfill profiles for any users who signed up before the trigger existed
insert into public.profiles (id, email, full_name)
select id, email, coalesce(raw_user_meta_data->>'full_name', '')
from auth.users
on conflict (id) do nothing;

-- 4. Ensure modules & lessons owner policies include explicit WITH CHECK for INSERT/UPDATE
drop policy if exists "Owners manage modules" on public.modules;
create policy "Owners manage modules" on public.modules
  for all using (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = modules.course_id and a.owner_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = modules.course_id and a.owner_id = auth.uid()
    )
  );

drop policy if exists "Owners manage lessons" on public.lessons;
create policy "Owners manage lessons" on public.lessons
  for all using (
    exists (
      select 1 from public.modules m
      join public.courses c on c.id = m.course_id
      join public.academies a on a.id = c.academy_id
      where m.id = lessons.module_id and a.owner_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.modules m
      join public.courses c on c.id = m.course_id
      join public.academies a on a.id = c.academy_id
      where m.id = lessons.module_id and a.owner_id = auth.uid()
    )
  );

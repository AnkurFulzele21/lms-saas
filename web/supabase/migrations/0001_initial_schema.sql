-- ============================================================================
-- Phase 2: Multi-Tenant LMS SaaS Database Schema (Supabase / PostgreSQL)
-- Run this in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. PROFILES (extends Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- Automatically create a profile row whenever a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. ACADEMIES (Tenants — each creator owns one or more branded academies)
create table if not exists public.academies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  slug text unique not null, -- e.g., "ankur-builds" -> /a/ankur-builds
  description text,
  logo_url text,
  stripe_account_id text,    -- Stripe Connect account for creator payouts
  plan text not null default 'free' check (plan in ('free', 'pro', 'scale')),
  created_at timestamptz not null default now()
);

create index if not exists idx_academies_owner on public.academies(owner_id);
create index if not exists idx_academies_slug on public.academies(slug);

-- 3. COURSES (Belong to an Academy / Tenant)
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  title text not null,
  slug text not null,
  description text,
  thumbnail_url text,
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'usd',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (academy_id, slug)
);

create index if not exists idx_courses_academy on public.courses(academy_id);

-- 4. MODULES (Chapters inside a Course)
create table if not exists public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_modules_course on public.modules(course_id);

-- 5. LESSONS (Videos / text content inside a Module, powered by Mux)
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null,
  content_markdown text,
  mux_asset_id text,
  mux_playback_id text,
  duration_seconds integer,
  is_free_preview boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_lessons_module on public.lessons(module_id);

-- 6. ENROLLMENTS (Unlocked via Stripe Webhook or free enrollment)
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  stripe_checkout_session_id text unique, -- Idempotency key for Stripe webhooks
  amount_paid_cents integer not null default 0,
  enrolled_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create index if not exists idx_enrollments_user on public.enrollments(user_id);
create index if not exists idx_enrollments_course on public.enrollments(course_id);

-- 7. LESSON PROGRESS (Tracks student completion per lesson)
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  is_completed boolean not null default false,
  last_position_seconds integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Tenant Isolation & Student Gating
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.academies enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;

-- Profiles: users can view & edit their own profile
create policy "Users view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id);

-- Academies: anyone can view public academies; only owner can insert/update/delete
create policy "Public can view academies" on public.academies
  for select using (true);
create policy "Owners manage own academies" on public.academies
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Courses: public sees published courses; academy owner sees & manages all their courses
create policy "Public views published courses" on public.courses
  for select using (
    is_published = true
    or exists (
      select 1 from public.academies a
      where a.id = courses.academy_id and a.owner_id = auth.uid()
    )
  );
create policy "Academy owners manage courses" on public.courses
  for all using (
    exists (
      select 1 from public.academies a
      where a.id = courses.academy_id and a.owner_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.academies a
      where a.id = courses.academy_id and a.owner_id = auth.uid()
    )
  );

-- Modules: readable if course is published or user owns academy
create policy "Read modules of published or owned courses" on public.modules
  for select using (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = modules.course_id
        and (c.is_published = true or a.owner_id = auth.uid())
    )
  );
create policy "Owners manage modules" on public.modules
  for all using (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = modules.course_id and a.owner_id = auth.uid()
    )
  );

-- Lessons: metadata readable for free previews, enrolled students, or academy owners
create policy "Read lessons if free preview, enrolled, or owner" on public.lessons
  for select using (
    is_free_preview = true
    or exists (
      select 1 from public.modules m
      join public.courses c on c.id = m.course_id
      join public.academies a on a.id = c.academy_id
      where m.id = lessons.module_id
        and (
          a.owner_id = auth.uid()
          or exists (
            select 1 from public.enrollments e
            where e.course_id = c.id and e.user_id = auth.uid()
          )
        )
    )
  );
create policy "Owners manage lessons" on public.lessons
  for all using (
    exists (
      select 1 from public.modules m
      join public.courses c on c.id = m.course_id
      join public.academies a on a.id = c.academy_id
      where m.id = lessons.module_id and a.owner_id = auth.uid()
    )
  );

-- Enrollments: students see their own; owners see enrollments for their courses
create policy "Students view own enrollments" on public.enrollments
  for select using (auth.uid() = user_id);
create policy "Owners view course enrollments" on public.enrollments
  for select using (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = enrollments.course_id and a.owner_id = auth.uid()
    )
  );

-- Lesson Progress: students manage only their own progress
create policy "Students manage own progress" on public.lesson_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- Migration 0003: Full-Featured LMS Admin Panel Schema (All 6 Sections)
-- ============================================================================

-- 1. Extend profiles with role, phone, moderation & login tracking
alter table public.profiles
  add column if not exists role text not null default 'student' check (role in ('student', 'support', 'instructor', 'super_admin')),
  add column if not exists phone text,
  add column if not exists is_banned boolean not null default false,
  add column if not exists last_login_at timestamptz;

-- 2. Extend courses with full catalog metadata, status, pricing & access settings
alter table public.courses
  add column if not exists status text not null default 'draft' check (status in ('draft', 'published', 'coming_soon', 'unlisted', 'archived')),
  add column if not exists subtitle text,
  add column if not exists category text not null default 'SaaS Building',
  add column if not exists difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  add column if not exists language text not null default 'English',
  add column if not exists learning_outcomes jsonb not null default '[]'::jsonb,
  add column if not exists prerequisites jsonb not null default '[]'::jsonb,
  add column if not exists promo_video_url text,
  add column if not exists pricing_model text not null default 'one_time' check (pricing_model in ('free', 'one_time', 'subscription')),
  add column if not exists sale_price_cents integer check (sale_price_cents is null or sale_price_cents >= 0),
  add column if not exists access_duration_days integer,
  add column if not exists enrollment_cap integer;

-- Sync existing is_published rows to status
update public.courses set status = 'published' where is_published = true and status = 'draft';

-- 3. Extend lessons with lesson_type, drip_days & attachments
alter table public.lessons
  add column if not exists lesson_type text not null default 'video' check (lesson_type in ('video', 'article', 'pdf', 'quiz')),
  add column if not exists drip_days integer not null default 0,
  add column if not exists attachments jsonb not null default '[]'::jsonb;

-- 4. Extend enrollments with gateway order details & expiry
alter table public.enrollments
  add column if not exists status text not null default 'paid' check (status in ('paid', 'pending', 'failed', 'refunded')),
  add column if not exists gateway text not null default 'manual',
  add column if not exists gateway_payment_id text,
  add column if not exists discount_cents integer not null default 0,
  add column if not exists tax_cents integer not null default 0,
  add column if not exists expires_at timestamptz;

-- 5. Coupons & Promo Codes
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  code text not null,
  discount_type text not null default 'percent' check (discount_type in ('percent', 'flat')),
  discount_value integer not null check (discount_value > 0),
  min_order_cents integer not null default 0,
  max_uses integer,
  current_uses integer not null default 0,
  one_per_student boolean not null default true,
  scope text not null default 'all' check (scope in ('all', 'specific')),
  course_id uuid references public.courses(id) on delete set null,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (academy_id, code)
);

-- 6. Course Bundles
create table if not exists public.course_bundles (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  title text not null,
  description text,
  price_cents integer not null default 0,
  course_ids jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Quizzes & Questions
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  title text not null,
  passing_pct integer not null default 75,
  time_limit_mins integer not null default 15,
  max_attempts integer not null default 3,
  shuffle_questions boolean not null default true,
  show_answers boolean not null default true,
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. Certificate Settings (1 per Academy)
create table if not exists public.certificate_settings (
  academy_id uuid primary key references public.academies(id) on delete cascade,
  auto_issue boolean not null default true,
  org_name text not null default 'CourseForge Academy',
  logo_url text,
  signature_url text,
  border_style text not null default 'minimal-charcoal',
  enable_qr_verification boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 9. Lesson Q&A / Discussions
create table if not exists public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  student_email text not null,
  question_text text not null,
  reply_text text,
  is_answered boolean not null default false,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. Course Reviews & Ratings
create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  student_name text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'featured', 'hidden')),
  created_at timestamptz not null default now()
);

-- 11. Platform & System Settings (1 per Academy)
create table if not exists public.platform_settings (
  academy_id uuid primary key references public.academies(id) on delete cascade,
  platform_name text not null default 'CourseForge',
  tagline text not null default 'Build & ship real SaaS products fast',
  support_email text,
  whatsapp_link text,
  announcement_enabled boolean not null default false,
  announcement_text text,
  announcement_link text,
  seo_title text,
  seo_description text,
  ga_id text,
  meta_pixel_id text,
  payment_mode text not null default 'test' check (payment_mode in ('test', 'live')),
  default_currency text not null default 'USD',
  business_name text,
  gstin text,
  business_address text,
  r2_url_expiry_hours integer not null default 2,
  max_upload_mb integer not null default 500,
  email_templates jsonb not null default '{"welcome":{"enabled":true,"subject":"Welcome to CourseForge!"},"receipt":{"enabled":true,"subject":"Your Course Purchase Receipt"},"certificate":{"enabled":true,"subject":"Congrats! Your Certificate is Ready"},"inactive":{"enabled":false,"subject":"Ready to continue your next lesson?"}}'::jsonb,
  maintenance_mode boolean not null default false,
  single_device_login boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 12. Admin Audit Logs
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  actor_email text not null,
  action text not null,
  details text,
  created_at timestamptz not null default now()
);

-- Enable RLS on all new tables
alter table public.coupons enable row level security;
alter table public.course_bundles enable row level security;
alter table public.quizzes enable row level security;
alter table public.certificate_settings enable row level security;
alter table public.lesson_questions enable row level security;
alter table public.course_reviews enable row level security;
alter table public.platform_settings enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Owner policies for all academy-scoped admin tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'coupons',
    'course_bundles',
    'quizzes',
    'certificate_settings',
    'lesson_questions',
    'course_reviews',
    'platform_settings',
    'admin_audit_logs'
  ] loop
    execute format('drop policy if exists "Academy owners manage %I" on public.%I', tbl, tbl);
    execute format(
      'create policy "Academy owners manage %I" on public.%I for all using (exists (select 1 from public.academies a where a.id = %I.academy_id and a.owner_id = auth.uid())) with check (exists (select 1 from public.academies a where a.id = %I.academy_id and a.owner_id = auth.uid()))',
      tbl, tbl, tbl, tbl
    );
  end loop;
end $$;

-- Allow academy owners to view all student profiles and manage enrollments for their courses
drop policy if exists "Academy owners view all profiles" on public.profiles;
create policy "Academy owners view all profiles" on public.profiles
  for select using (
    auth.uid() = id
    or exists (select 1 from public.academies a where a.owner_id = auth.uid())
  );

drop policy if exists "Academy owners update profiles" on public.profiles;
create policy "Academy owners update profiles" on public.profiles
  for update using (
    auth.uid() = id
    or exists (select 1 from public.academies a where a.owner_id = auth.uid())
  );

drop policy if exists "Owners manage enrollments" on public.enrollments;
create policy "Owners manage enrollments" on public.enrollments
  for all using (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = enrollments.course_id and a.owner_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.courses c
      join public.academies a on a.id = c.academy_id
      where c.id = enrollments.course_id and a.owner_id = auth.uid()
    )
  );

-- Grants for authenticated & anon
grant select, insert, update, delete on
  public.coupons,
  public.course_bundles,
  public.quizzes,
  public.certificate_settings,
  public.lesson_questions,
  public.course_reviews,
  public.platform_settings,
  public.admin_audit_logs
to authenticated;

grant select on public.platform_settings, public.course_reviews to anon;
notify pgrst, 'reload schema';

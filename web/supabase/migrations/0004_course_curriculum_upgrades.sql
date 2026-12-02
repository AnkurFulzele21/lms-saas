-- ============================================================================
-- Migration 0004: Complete 4-Tab Course & Curriculum Editor Columns
-- Run in Supabase Dashboard -> SQL Editor (after 0003)
-- ============================================================================

alter table public.courses
  add column if not exists target_audience jsonb not null default '[]'::jsonb,
  add column if not exists enrollment_open boolean not null default true,
  add column if not exists completion_rule text not null default 'all_lessons' check (completion_rule in ('all_lessons', 'all_lessons_plus_quiz')),
  add column if not exists certificate_enabled boolean not null default true,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists og_image_url text;

alter table public.modules
  add column if not exists description text,
  add column if not exists drip_days integer not null default 0;

alter table public.lessons
  add column if not exists video_key text,
  add column if not exists is_published boolean not null default true;

notify pgrst, 'reload schema';

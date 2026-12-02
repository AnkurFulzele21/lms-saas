-- ============================================================================
-- Migration 0006: Inline Lesson Quiz Data for Curriculum Builder
-- ============================================================================

alter table public.lessons
  add column if not exists quiz_data jsonb;

notify pgrst, 'reload schema';

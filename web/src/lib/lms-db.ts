import { createClient } from "@/lib/supabase/client";
import type { CourseItem, LessonItem, ModuleItem } from "@/lib/lms-data";

export interface DbAcademy {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  plan: string;
}

export async function getCurrentUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function ensureUserProfile(userId: string, email: string, fullName?: string) {
  const supabase = createClient();

  const { data: existing, error: selectErr } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (!selectErr && existing) return;

  const { error: insertErr } = await supabase.from("profiles").insert({
    id: userId,
    email,
    full_name: fullName?.trim() || email.split("@")[0] || "Builder",
  });

  if (insertErr && insertErr.code !== "23505") {
    throw new Error(`Profile sync failed: ${insertErr.message}`);
  }
}

export async function getOrCreateDefaultAcademy(
  userId: string,
  email: string,
  fullName?: string
): Promise<DbAcademy> {
  await ensureUserProfile(userId, email, fullName);
  const supabase = createClient();

  const { data: existing, error: selectErr } = await supabase
    .from("academies")
    .select("id, owner_id, name, slug, plan")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (selectErr) throw new Error(selectErr.message);
  if (existing) return existing;

  const baseName = fullName?.trim() ? `${fullName.trim()}'s Academy` : "My LMS Academy";
  const slug = `academy-${userId.slice(0, 8)}`;

  const { data: created, error: insertErr } = await supabase
    .from("academies")
    .insert({
      owner_id: userId,
      name: baseName,
      slug,
      description: "Courses built and hosted on CourseForge LMS.",
    })
    .select("id, owner_id, name, slug, plan")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      const { data: retry, error: retryErr } = await supabase
        .from("academies")
        .select("id, owner_id, name, slug, plan")
        .eq("owner_id", userId)
        .order("created_at", { ascending: true })
        .limit(1)
        .single();
      if (!retryErr && retry) return retry;
    }
    throw new Error(insertErr.message);
  }
  return created;
}

function formatDuration(secs: number): string {
  if (!secs || secs <= 0) return "0:00";
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function mapLessonRow(
  l: {
    id: string;
    title: string;
    lesson_type?: string | null;
    content_markdown: string | null;
    duration_seconds: number | null;
    is_free_preview: boolean;
    mux_playback_id: string | null;
    quiz_data?: unknown;
    position: number;
  },
  completedLessonIds: Set<string> = new Set()
): LessonItem {
  const secs = l.duration_seconds ?? 0;
  return {
    id: l.id,
    title: l.title,
    lessonType: (l.lesson_type as LessonItem["lessonType"]) || "video",
    duration: formatDuration(secs),
    durationSeconds: secs,
    isFreePreview: l.is_free_preview,
    completed: completedLessonIds.has(l.id),
    muxPlaybackId: l.mux_playback_id ?? undefined,
    summary: l.content_markdown || "",
    quizData: (l.quiz_data as LessonItem["quizData"]) || undefined,
    resources: [],
  };
}

function mapDbCourseToUi(
  row: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    price_cents: number;
    is_published: boolean;
    updated_at: string;
    modules?: {
      id: string;
      title: string;
      position: number;
      lessons?: {
        id: string;
        title: string;
        content_markdown: string | null;
        duration_seconds: number | null;
        is_free_preview: boolean;
        mux_playback_id: string | null;
        position: number;
      }[];
    }[];
  },
  completedLessonIds: Set<string> = new Set()
): CourseItem {
  const modules: ModuleItem[] = (row.modules ?? [])
    .sort((a, b) => a.position - b.position)
    .map((m) => ({
      id: m.id,
      title: m.title,
      lessons: (m.lessons ?? [])
        .sort((a, b) => a.position - b.position)
        .map((l) => mapLessonRow(l, completedLessonIds)),
    }));

  const allLessons = modules.flatMap((m) => m.lessons);
  const completedCount = allLessons.filter((l) => completedLessonIds.has(l.id)).length;
  const progress = allLessons.length > 0 ? Math.round((completedCount / allLessons.length) * 100) : 0;

  const totalSecs = allLessons.reduce((sum, l) => sum + l.durationSeconds, 0);
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.description || "",
    category: "Course",
    instructor: "Academy Creator",
    price: Math.round((row.price_cents ?? 0) / 100),
    students: 0,
    status: row.is_published ? "Published" : "Draft",
    progress,
    totalDuration: hours > 0 ? `${hours}h ${mins}m` : `${mins}m`,
    updatedAt: new Date(row.updated_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    modules,
  };
}

export async function fetchInstructorCourses(academyId: string): Promise<CourseItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("courses")
    .select(
      "id, slug, title, description, price_cents, is_published, updated_at, modules(id, title, position, lessons(id, title, content_markdown, duration_seconds, is_free_preview, mux_playback_id, position))"
    )
    .eq("academy_id", academyId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapDbCourseToUi(row));
}

export async function fetchPublishedCatalog(completedIds: string[] = []): Promise<CourseItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("courses")
    .select(
      "id, slug, title, description, price_cents, is_published, updated_at, modules(id, title, position, lessons(id, title, content_markdown, duration_seconds, is_free_preview, mux_playback_id, position))"
    )
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  const completedSet = new Set(completedIds);
  return (data ?? []).map((row) => mapDbCourseToUi(row, completedSet));
}

export async function createCourseWithFirstLesson(params: {
  academyId: string;
  title: string;
  description: string;
  priceUsd: number;
  firstLessonTitle: string;
}): Promise<CourseItem> {
  const supabase = createClient();
  const baseSlug = params.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const slug = `${baseSlug || "course"}-${Date.now().toString().slice(-4)}`;

  const { data: course, error: courseErr } = await supabase
    .from("courses")
    .insert({
      academy_id: params.academyId,
      title: params.title.trim(),
      slug,
      description: params.description.trim() || "Course created in CourseForge LMS.",
      price_cents: Math.max(0, Math.round(params.priceUsd * 100)),
      is_published: false,
    })
    .select("id, slug, title, description, price_cents, is_published, updated_at")
    .single();

  if (courseErr) throw new Error(`Course insert failed: ${courseErr.message}`);

  const { data: mod, error: modErr } = await supabase
    .from("modules")
    .insert({
      course_id: course.id,
      title: "Module 1: Getting Started",
      position: 0,
    })
    .select("id, title, position")
    .single();

  if (modErr) throw new Error(`Module insert failed: ${modErr.message}`);

  const { data: lesson, error: lessonErr } = await supabase
    .from("lessons")
    .insert({
      module_id: mod.id,
      title: params.firstLessonTitle.trim() || "Lesson 1: Welcome",
      content_markdown: "First lesson created in Supabase PostgreSQL.",
      duration_seconds: 600,
      is_free_preview: true,
      position: 0,
    })
    .select("id, title, content_markdown, duration_seconds, is_free_preview, mux_playback_id, position")
    .single();

  if (lessonErr) throw new Error(`Lesson insert failed: ${lessonErr.message}`);

  return mapDbCourseToUi({
    ...course,
    modules: [{ ...mod, lessons: [lesson] }],
  });
}

export async function updateCourseDetails(
  courseId: string,
  updates: { title?: string; description?: string; priceUsd?: number; isPublished?: boolean }
): Promise<void> {
  const supabase = createClient();
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof updates.title === "string") payload.title = updates.title.trim();
  if (typeof updates.description === "string") payload.description = updates.description.trim();
  if (typeof updates.priceUsd === "number") payload.price_cents = Math.max(0, Math.round(updates.priceUsd * 100));
  if (typeof updates.isPublished === "boolean") payload.is_published = updates.isPublished;

  const { data, error } = await supabase
    .from("courses")
    .update(payload)
    .eq("id", courseId)
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Course update blocked (check ownership/RLS).");
}

export async function updateCoursePublishStatus(courseId: string, isPublished: boolean): Promise<void> {
  await updateCourseDetails(courseId, { isPublished });
}

export async function deleteCourse(courseId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("courses").delete().eq("id", courseId);
  if (error) throw new Error(error.message);
}

// ============================================================================
// MODULE CRUD (Full Instructor Control)
// ============================================================================
export async function createModule(courseId: string, title: string, position: number): Promise<ModuleItem> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("modules")
    .insert({ course_id: courseId, title: title.trim(), position })
    .select("id, title, position")
    .single();

  if (error) throw new Error(error.message);
  return { id: data.id, title: data.title, lessons: [] };
}

export async function updateModuleTitle(moduleId: string, title: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("modules").update({ title: title.trim() }).eq("id", moduleId);
  if (error) throw new Error(error.message);
}

export async function updateModulePositions(orderedIds: string[]): Promise<void> {
  const supabase = createClient();
  await Promise.all(
    orderedIds.map((id, idx) => supabase.from("modules").update({ position: idx }).eq("id", id))
  );
}

export async function deleteModule(moduleId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("modules").delete().eq("id", moduleId);
  if (error) throw new Error(error.message);
}

// ============================================================================
// LESSON CRUD (Full Instructor Control)
// ============================================================================
export async function createLesson(params: {
  moduleId: string;
  title: string;
  summary: string;
  durationMinutes: number;
  isFreePreview: boolean;
  videoUrl: string;
  position: number;
}): Promise<LessonItem> {
  const supabase = createClient();
  const durationSeconds = Math.max(0, Math.round(params.durationMinutes * 60));
  const { data, error } = await supabase
    .from("lessons")
    .insert({
      module_id: params.moduleId,
      title: params.title.trim(),
      content_markdown: params.summary.trim(),
      duration_seconds: durationSeconds,
      is_free_preview: params.isFreePreview,
      mux_playback_id: params.videoUrl.trim() || null,
      position: params.position,
    })
    .select("id, title, content_markdown, duration_seconds, is_free_preview, mux_playback_id, position")
    .single();

  if (error) throw new Error(error.message);
  return mapLessonRow(data);
}

export async function updateLesson(params: {
  lessonId: string;
  title: string;
  summary: string;
  durationMinutes: number;
  isFreePreview: boolean;
  videoUrl: string;
}): Promise<LessonItem> {
  const supabase = createClient();
  const durationSeconds = Math.max(0, Math.round(params.durationMinutes * 60));
  const { data, error } = await supabase
    .from("lessons")
    .update({
      title: params.title.trim(),
      content_markdown: params.summary.trim(),
      duration_seconds: durationSeconds,
      is_free_preview: params.isFreePreview,
      mux_playback_id: params.videoUrl.trim() || null,
    })
    .eq("id", params.lessonId)
    .select("id, title, content_markdown, duration_seconds, is_free_preview, mux_playback_id, position")
    .single();

  if (error) throw new Error(error.message);
  return mapLessonRow(data);
}

export async function updateLessonPositions(orderedIds: string[]): Promise<void> {
  const supabase = createClient();
  await Promise.all(
    orderedIds.map((id, idx) => supabase.from("lessons").update({ position: idx }).eq("id", id))
  );
}

export async function deleteLesson(lessonId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("lessons").delete().eq("id", lessonId);
  if (error) throw new Error(error.message);
}

// ============================================================================
// COURSE PLAYER & PROGRESS
// ============================================================================
export async function fetchCourseById(courseId: string): Promise<CourseItem | null> {
  const supabase = createClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseId);
  const query = supabase
    .from("courses")
    .select(
      "id, slug, title, description, price_cents, is_published, updated_at, modules(id, title, position, lessons(id, title, lesson_type, content_markdown, duration_seconds, is_free_preview, mux_playback_id, quiz_data, position))"
    );

  const { data, error } = isUuid
    ? await query.eq("id", courseId).maybeSingle()
    : await query.eq("slug", courseId).maybeSingle();

  if (error || !data) return null;
  return mapDbCourseToUi(data);
}

export async function fetchCompletedLessonIds(userId: string): Promise<string[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("user_id", userId)
    .eq("is_completed", true);

  if (error) return [];
  return (data ?? []).map((r) => r.lesson_id);
}

export async function upsertLessonCompletion(
  userId: string,
  lessonId: string,
  isCompleted: boolean
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("lesson_progress").upsert(
    {
      user_id: userId,
      lesson_id: lessonId,
      is_completed: isCompleted,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,lesson_id" }
  );
  if (error) throw new Error(error.message);
}

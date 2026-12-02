import { createClient } from "@/lib/supabase/client";
import type { LessonQuizData } from "@/lib/lms-data";

export interface EditorLesson {
  id: string;
  module_id: string;
  title: string;
  lesson_type: "video" | "article" | "pdf" | "quiz";
  content_markdown: string;
  mux_playback_id: string;
  video_key: string;
  duration_seconds: number;
  is_free_preview: boolean;
  is_published: boolean;
  drip_days: number;
  attachments: { name: string; url: string }[];
  quiz_data: LessonQuizData | null;
  position: number;
}

export interface EditorModule {
  id: string;
  course_id: string;
  title: string;
  description: string;
  drip_days: number;
  position: number;
  lessons: EditorLesson[];
}

export interface EditorCourse {
  id: string;
  academy_id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  category: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  language: string;
  thumbnail_url: string;
  promo_video_url: string;
  learning_outcomes: string[];
  prerequisites: string[];
  target_audience: string[];
  pricing_model: "free" | "one_time" | "subscription";
  price_cents: number;
  sale_price_cents: number | null;
  currency: string;
  access_duration_days: number | null;
  enrollment_open: boolean;
  enrollment_cap: number | null;
  completion_rule: "all_lessons" | "all_lessons_plus_quiz";
  certificate_enabled: boolean;
  seo_title: string;
  seo_description: string;
  og_image_url: string;
  status: "draft" | "published" | "coming_soon" | "unlisted" | "archived";
  is_published: boolean;
  updated_at: string;
  modules: EditorModule[];
}

export async function fetchEditorCourse(courseId: string): Promise<EditorCourse | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("courses")
    .select("*, modules(*, lessons(*))")
    .eq("id", courseId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const rawModules = (data.modules ?? []) as Array<Record<string, unknown>>;
  const modules: EditorModule[] = rawModules
    .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0))
    .map((m) => {
      const rawLessons = (m.lessons ?? []) as Array<Record<string, unknown>>;
      return {
        id: String(m.id),
        course_id: String(m.course_id),
        title: String(m.title ?? ""),
        description: String(m.description ?? ""),
        drip_days: Number(m.drip_days ?? 0),
        position: Number(m.position ?? 0),
        lessons: rawLessons
          .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0))
          .map((l) => ({
            id: String(l.id),
            module_id: String(l.module_id),
            title: String(l.title ?? ""),
            lesson_type: (l.lesson_type as EditorLesson["lesson_type"]) || "video",
            content_markdown: String(l.content_markdown ?? ""),
            mux_playback_id: String(l.mux_playback_id ?? ""),
            video_key: String(l.video_key ?? ""),
            duration_seconds: Number(l.duration_seconds ?? 0),
            is_free_preview: Boolean(l.is_free_preview),
            is_published: l.is_published === undefined ? true : Boolean(l.is_published),
            drip_days: Number(l.drip_days ?? 0),
            attachments: Array.isArray(l.attachments)
              ? (l.attachments as { name: string; url: string }[])
              : [],
            quiz_data: (l.quiz_data as LessonQuizData | null) || null,
            position: Number(l.position ?? 0),
          })),
      };
    });

  return {
    id: String(data.id),
    academy_id: String(data.academy_id),
    title: String(data.title ?? ""),
    slug: String(data.slug ?? ""),
    subtitle: String(data.subtitle ?? ""),
    description: String(data.description ?? ""),
    category: String(data.category ?? "SaaS Building"),
    difficulty: (data.difficulty as EditorCourse["difficulty"]) || "Beginner",
    language: String(data.language ?? "English"),
    thumbnail_url: String(data.thumbnail_url ?? ""),
    promo_video_url: String(data.promo_video_url ?? ""),
    learning_outcomes: Array.isArray(data.learning_outcomes) ? data.learning_outcomes : [],
    prerequisites: Array.isArray(data.prerequisites) ? data.prerequisites : [],
    target_audience: Array.isArray(data.target_audience) ? data.target_audience : [],
    pricing_model: (data.pricing_model as EditorCourse["pricing_model"]) || "one_time",
    price_cents: Number(data.price_cents ?? 0),
    sale_price_cents: data.sale_price_cents !== null && data.sale_price_cents !== undefined ? Number(data.sale_price_cents) : null,
    currency: String(data.currency ?? "usd"),
    access_duration_days:
      data.access_duration_days !== null && data.access_duration_days !== undefined
        ? Number(data.access_duration_days)
        : null,
    enrollment_open: data.enrollment_open === undefined ? true : Boolean(data.enrollment_open),
    enrollment_cap:
      data.enrollment_cap !== null && data.enrollment_cap !== undefined
        ? Number(data.enrollment_cap)
        : null,
    completion_rule: (data.completion_rule as EditorCourse["completion_rule"]) || "all_lessons",
    certificate_enabled:
      data.certificate_enabled === undefined ? true : Boolean(data.certificate_enabled),
    seo_title: String(data.seo_title ?? ""),
    seo_description: String(data.seo_description ?? ""),
    og_image_url: String(data.og_image_url ?? ""),
    status:
      (data.status as EditorCourse["status"]) || (data.is_published ? "published" : "draft"),
    is_published: Boolean(data.is_published),
    updated_at: String(data.updated_at),
    modules,
  };
}

export async function saveEditorCourse(course: EditorCourse): Promise<void> {
  const supabase = createClient();
  const isPublished = course.status === "published";

  const { error } = await supabase
    .from("courses")
    .update({
      title: course.title.trim(),
      slug: course.slug.trim(),
      subtitle: course.subtitle.trim() || null,
      description: course.description.trim() || null,
      category: course.category,
      difficulty: course.difficulty,
      language: course.language,
      thumbnail_url: course.thumbnail_url.trim() || null,
      promo_video_url: course.promo_video_url.trim() || null,
      learning_outcomes: course.learning_outcomes.filter((s) => s.trim()),
      prerequisites: course.prerequisites.filter((s) => s.trim()),
      target_audience: course.target_audience.filter((s) => s.trim()),
      pricing_model: course.pricing_model,
      price_cents: course.pricing_model === "free" ? 0 : Math.max(0, course.price_cents),
      sale_price_cents:
        course.pricing_model === "free" ? null : course.sale_price_cents,
      currency: course.currency,
      access_duration_days: course.access_duration_days,
      enrollment_open: course.enrollment_open,
      enrollment_cap: course.enrollment_cap,
      completion_rule: course.completion_rule,
      certificate_enabled: course.certificate_enabled,
      seo_title: course.seo_title.trim() || null,
      seo_description: course.seo_description.trim() || null,
      og_image_url: course.og_image_url.trim() || null,
      status: course.status,
      is_published: isPublished,
      updated_at: new Date().toISOString(),
    })
    .eq("id", course.id);

  if (error) throw new Error(error.message);
}

export async function createEditorModule(params: {
  courseId: string;
  title: string;
  description: string;
  dripDays: number;
  position: number;
}): Promise<EditorModule> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("modules")
    .insert({
      course_id: params.courseId,
      title: params.title.trim(),
      description: params.description.trim() || null,
      drip_days: Math.max(0, params.dripDays),
      position: params.position,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    course_id: data.course_id,
    title: data.title,
    description: data.description || "",
    drip_days: data.drip_days || 0,
    position: data.position || 0,
    lessons: [],
  };
}

export async function saveEditorLesson(params: {
  lessonId?: string;
  moduleId: string;
  title: string;
  lessonType: EditorLesson["lesson_type"];
  contentMarkdown: string;
  videoUrl: string;
  videoKey: string;
  durationMinutes: number;
  isFreePreview: boolean;
  isPublished: boolean;
  dripDays: number;
  attachments: { name: string; url: string }[];
  quizData?: LessonQuizData | null;
  position: number;
}): Promise<EditorLesson> {
  const supabase = createClient();
  const payload = {
    module_id: params.moduleId,
    title: params.title.trim(),
    lesson_type: params.lessonType,
    content_markdown: params.contentMarkdown.trim() || null,
    mux_playback_id: params.videoUrl.trim() || null,
    video_key: params.videoKey.trim() || null,
    duration_seconds: Math.max(0, Math.round(params.durationMinutes * 60)),
    is_free_preview: params.isFreePreview,
    is_published: params.isPublished,
    drip_days: Math.max(0, params.dripDays),
    attachments: params.attachments.filter((a) => a.name.trim() && a.url.trim()),
    quiz_data: params.lessonType === "quiz" ? params.quizData || null : null,
    position: params.position,
  };

  const { data, error } = params.lessonId
    ? await supabase.from("lessons").update(payload).eq("id", params.lessonId).select("*").single()
    : await supabase.from("lessons").insert(payload).select("*").single();

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    module_id: data.module_id,
    title: data.title,
    lesson_type: data.lesson_type || "video",
    content_markdown: data.content_markdown || "",
    mux_playback_id: data.mux_playback_id || "",
    video_key: data.video_key || "",
    duration_seconds: data.duration_seconds || 0,
    is_free_preview: Boolean(data.is_free_preview),
    is_published: data.is_published === undefined ? true : Boolean(data.is_published),
    drip_days: data.drip_days || 0,
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    quiz_data: (data.quiz_data as LessonQuizData | null) || null,
    position: data.position || 0,
  };
}

export async function duplicateFullCourse(sourceCourseId: string): Promise<string> {
  const source = await fetchEditorCourse(sourceCourseId);
  if (!source) throw new Error("Source course not found");
  const supabase = createClient();

  const { data: newCourse, error: cErr } = await supabase
    .from("courses")
    .insert({
      academy_id: source.academy_id,
      title: `${source.title} (Copy)`,
      slug: `${source.slug}-copy-${Date.now().toString().slice(-4)}`,
      subtitle: source.subtitle || null,
      description: source.description || null,
      category: source.category,
      difficulty: source.difficulty,
      language: source.language,
      thumbnail_url: source.thumbnail_url || null,
      promo_video_url: source.promo_video_url || null,
      learning_outcomes: source.learning_outcomes,
      prerequisites: source.prerequisites,
      target_audience: source.target_audience,
      pricing_model: source.pricing_model,
      price_cents: source.price_cents,
      sale_price_cents: source.sale_price_cents,
      currency: source.currency,
      access_duration_days: source.access_duration_days,
      status: "draft",
      is_published: false,
    })
    .select("id")
    .single();
  if (cErr) throw new Error(cErr.message);

  for (const mod of source.modules) {
    const { data: newMod } = await supabase
      .from("modules")
      .insert({
        course_id: newCourse.id,
        title: mod.title,
        description: mod.description || null,
        drip_days: mod.drip_days,
        position: mod.position,
      })
      .select("id")
      .single();

    if (newMod && mod.lessons.length > 0) {
      await supabase.from("lessons").insert(
        mod.lessons.map((l) => ({
          module_id: newMod.id,
          title: l.title,
          lesson_type: l.lesson_type,
          content_markdown: l.content_markdown || null,
          mux_playback_id: l.mux_playback_id || null,
          video_key: l.video_key || null,
          duration_seconds: l.duration_seconds,
          is_free_preview: l.is_free_preview,
          is_published: l.is_published,
          drip_days: l.drip_days,
          attachments: l.attachments,
          position: l.position,
        }))
      );
    }
  }
  return newCourse.id;
}

"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquare,
  Paperclip,
  Pin,
  Plus,
  Save,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import type { LessonQuizData } from "@/lib/lms-data";
import {
  createEditorModule,
  type EditorCourse,
  type EditorLesson,
  fetchEditorCourse,
  saveEditorCourse,
  saveEditorLesson,
} from "@/lib/course-editor-db";
import {
  deleteLesson,
  deleteModule,
  updateLessonPositions,
  updateModulePositions,
  updateModuleTitle,
} from "@/lib/lms-db";
import {
  type CertificateSettingsRecord,
  type CourseReviewRecord,
  deleteLessonQuestion,
  fetchCertificateSettings,
  fetchLessonQuestions,
  fetchReviews,
  type LessonQuestionRecord,
  replyLessonQuestion,
  saveCertificateSettings,
  togglePinQuestion,
  updateReviewStatus,
} from "@/lib/admin-db";

interface LessonModalState {
  lessonId?: string;
  moduleId: string;
  position: number;
  title: string;
  lessonType: EditorLesson["lesson_type"];
  contentMarkdown: string;
  videoUrl: string;
  videoKey: string;
  durationMinutes: string;
  isFreePreview: boolean;
  isPublished: boolean;
  dripDays: string;
  attachments: { name: string; url: string }[];
  quizData: LessonQuizData;
}

const DEFAULT_QUIZ_DATA: LessonQuizData = {
  passingPct: 75,
  timeLimitMins: 10,
  questions: [
    {
      prompt: "",
      options: ["Option A", "Option B", "Option C", "Option D"],
      correctIndex: 0,
    },
  ],
};

export default function FourTabCourseEditorPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = use(params);
  const [tab, setTab] = useState<"basic" | "curriculum" | "pricing" | "seo" | "community">("basic");
  const [course, setCourse] = useState<EditorCourse | null>(null);
  const [cert, setCert] = useState<CertificateSettingsRecord | null>(null);
  const [questions, setQuestions] = useState<LessonQuestionRecord[]>([]);
  const [reviews, setReviews] = useState<CourseReviewRecord[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Module creation/editing
  const [newModTitle, setNewModTitle] = useState("");
  const [newModDrip, setNewModDrip] = useState("0");
  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [editingModTitle, setEditingModTitle] = useState("");

  // Lesson modal
  const [lessonModal, setLessonModal] = useState<LessonModalState | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const c = await fetchEditorCourse(courseId);
      setCourse(c);
      if (c) {
        const lessonIds = new Set(c.modules.flatMap((m) => m.lessons.map((l) => l.id)));
        const [cs, allQ, allRev] = await Promise.all([
          fetchCertificateSettings(c.academy_id),
          fetchLessonQuestions(c.academy_id).catch(() => []),
          fetchReviews(c.academy_id).catch(() => []),
        ]);
        setCert(cs);
        setQuestions(allQ.filter((q) => !q.lesson_id || lessonIds.has(q.lesson_id)));
        setReviews(allRev.filter((r) => !r.course_id || r.course_id === c.id));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load course");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSaveCourse() {
    if (!course) return;
    setSaving(true);
    try {
      await saveEditorCourse(course);
      toast.success("Course saved to Supabase!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed — run 0004 migration if columns are missing");
    } finally {
      setSaving(false);
    }
  }

  function updateListField(
    field: "learning_outcomes" | "prerequisites" | "target_audience",
    idx: number,
    value: string
  ) {
    if (!course) return;
    const next = [...course[field]];
    next[idx] = value;
    setCourse({ ...course, [field]: next });
  }

  function addListItem(field: "learning_outcomes" | "prerequisites" | "target_audience") {
    if (!course) return;
    setCourse({ ...course, [field]: [...course[field], ""] });
  }

  function removeListItem(
    field: "learning_outcomes" | "prerequisites" | "target_audience",
    idx: number
  ) {
    if (!course) return;
    setCourse({ ...course, [field]: course[field].filter((_, i) => i !== idx) });
  }

  async function handleAddModule(e: React.FormEvent) {
    e.preventDefault();
    if (!course || !newModTitle.trim()) return;
    try {
      const created = await createEditorModule({
        courseId: course.id,
        title: newModTitle,
        description: "",
        dripDays: Number(newModDrip) || 0,
        position: course.modules.length,
      });
      setCourse({ ...course, modules: [...course.modules, created] });
      setNewModTitle("");
      setNewModDrip("0");
      toast.success("Module added!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add module");
    }
  }

  async function handleMoveModule(idx: number, dir: -1 | 1) {
    if (!course) return;
    const target = idx + dir;
    if (target < 0 || target >= course.modules.length) return;
    const next = [...course.modules];
    [next[idx], next[target]] = [next[target], next[idx]];
    setCourse({ ...course, modules: next });
    await updateModulePositions(next.map((m) => m.id));
    toast.success("Module order saved.");
  }

  async function handleMoveLesson(modId: string, idx: number, dir: -1 | 1) {
    if (!course) return;
    const mod = course.modules.find((m) => m.id === modId);
    if (!mod) return;
    const target = idx + dir;
    if (target < 0 || target >= mod.lessons.length) return;
    const nextLessons = [...mod.lessons];
    [nextLessons[idx], nextLessons[target]] = [nextLessons[target], nextLessons[idx]];
    setCourse({
      ...course,
      modules: course.modules.map((m) => (m.id === modId ? { ...m, lessons: nextLessons } : m)),
    });
    await updateLessonPositions(nextLessons.map((l) => l.id));
    toast.success("Lesson order saved.");
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!course || !lessonModal || !lessonModal.title.trim()) return;
    setSavingLesson(true);
    try {
      const saved = await saveEditorLesson({
        lessonId: lessonModal.lessonId,
        moduleId: lessonModal.moduleId,
        title: lessonModal.title,
        lessonType: lessonModal.lessonType,
        contentMarkdown: lessonModal.contentMarkdown,
        videoUrl: lessonModal.videoUrl,
        videoKey: lessonModal.videoKey,
        durationMinutes: Number(lessonModal.durationMinutes) || 0,
        isFreePreview: lessonModal.isFreePreview,
        isPublished: lessonModal.isPublished,
        dripDays: Number(lessonModal.dripDays) || 0,
        attachments: lessonModal.attachments,
        quizData:
          lessonModal.lessonType === "quiz"
            ? {
                ...lessonModal.quizData,
                questions: lessonModal.quizData.questions.filter((q) => q.prompt.trim()),
              }
            : null,
        position: lessonModal.position,
      });

      setCourse({
        ...course,
        modules: course.modules.map((m) => {
          if (m.id !== lessonModal.moduleId) return m;
          const exists = m.lessons.some((l) => l.id === saved.id);
          return {
            ...m,
            lessons: exists
              ? m.lessons.map((l) => (l.id === saved.id ? saved : l))
              : [...m.lessons, saved],
          };
        }),
      });
      setLessonModal(null);
      toast.success("Lesson saved to Supabase!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save lesson");
    } finally {
      setSavingLesson(false);
    }
  }

  if (loading) {
    return (
      <AppShell role="instructor" breadcrumb="Course Editor">
        <div className="flex items-center justify-center gap-2 py-24 text-[13.5px] text-[#6E6D6A]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading 4-tab Course Editor...
        </div>
      </AppShell>
    );
  }

  if (!course) {
    return (
      <AppShell role="instructor" breadcrumb="Not Found">
        <div className="rounded-2xl border border-[#EAE8E3] bg-white p-12 text-center">
          <p className="text-lg font-semibold">Course not found</p>
          <Link href="/admin/courses" className="mt-4 inline-flex rounded-xl bg-[#18181B] px-4 py-2 text-[13px] text-white">
            Back to Courses
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell role="instructor" breadcrumb={`Course Editor / ${course.title}`}>
      {/* Sticky Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6E6D6A] hover:text-[#18181B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Courses
          </Link>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#18181B]">
            {course.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={course.status}
            onChange={(e) =>
              setCourse({ ...course, status: e.target.value as EditorCourse["status"] })
            }
            className="h-9 rounded-xl border border-[#EAE8E3] bg-white px-3 text-[12.5px] font-medium text-[#18181B]"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="coming_soon">Coming Soon</option>
            <option value="unlisted">Unlisted</option>
            <option value="archived">Archived</option>
          </select>

          <Link
            href={`/learn/${course.slug}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-white px-3.5 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
          >
            Preview as Student
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveCourse}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[12.5px] font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Changes
          </button>
        </div>
      </div>

      {/* 5 Essential Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            { id: "basic", label: "1. Basic Info & Sales" },
            { id: "curriculum", label: `2. Curriculum & Quizzes (${course.modules.length})` },
            { id: "pricing", label: "3. Pricing & Access" },
            { id: "seo", label: "4. Completion & SEO" },
            { id: "community", label: `5. Q&A, Reviews & Certificate (${questions.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-[12.5px] font-medium transition ${
              tab === t.id
                ? "bg-[#18181B] text-white"
                : "border border-[#EAE8E3] bg-white text-[#6E6D6A] hover:text-[#18181B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: BASIC INFO & SALES DETAILS */}
      {tab === "basic" && (
        <section className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-6 lg:col-span-7">
            <h2 className="text-[15px] font-semibold text-[#18181B]">Core Identity</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Course Title</label>
                <input
                  type="text"
                  value={course.title}
                  onChange={(e) => setCourse({ ...course, title: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">URL Slug</label>
                <input
                  type="text"
                  value={course.slug}
                  onChange={(e) => setCourse({ ...course, slug: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 font-mono text-[12.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Category</label>
                <select
                  value={course.category}
                  onChange={(e) => setCourse({ ...course, category: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                >
                  {["SaaS Building", "Vibe Coding", "AI Agents", "Web Dev", "Design", "Business"].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Difficulty</label>
                <select
                  value={course.difficulty}
                  onChange={(e) =>
                    setCourse({ ...course, difficulty: e.target.value as EditorCourse["difficulty"] })
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Language</label>
                <select
                  value={course.language}
                  onChange={(e) => setCourse({ ...course, language: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                >
                  {["English", "Hindi", "Marathi", "Spanish"].map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Catchy Subtitle</label>
                <input
                  type="text"
                  value={course.subtitle}
                  onChange={(e) => setCourse({ ...course, subtitle: e.target.value })}
                  placeholder="1-2 line hook shown under the title on the sales page"
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Full Course Description (Markdown)
                </label>
                <textarea
                  rows={5}
                  value={course.description}
                  onChange={(e) => setCourse({ ...course, description: e.target.value })}
                  className="w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] p-3 text-[13px]"
                />
              </div>
            </div>
          </div>

          {/* Right: Sales Conversion Bullet Lists + Media */}
          <div className="space-y-5 lg:col-span-5">
            {(
              [
                { key: "learning_outcomes", label: "What You'll Learn (Outcomes)" },
                { key: "prerequisites", label: "Prerequisites / Requirements" },
                { key: "target_audience", label: "Who This Course Is For" },
              ] as const
            ).map((block) => (
              <div key={block.key} className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#18181B]">{block.label}</h3>
                  <button
                    type="button"
                    onClick={() => addListItem(block.key)}
                    className="rounded-lg bg-[#F5F4F0] px-2.5 py-1 text-[11.5px] font-medium text-[#18181B]"
                  >
                    + Add Bullet
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {course[block.key].map((item, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => updateListField(block.key, idx, e.target.value)}
                        placeholder="Enter bullet point..."
                        className="h-9 flex-1 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
                      />
                      <button
                        type="button"
                        onClick={() => removeListItem(block.key, idx)}
                        className="rounded-lg border border-[#EAE8E3] px-2 text-[#6E6D6A] hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {course[block.key].length === 0 && (
                    <p className="text-[12px] text-[#8C8B87]">No bullets added yet.</p>
                  )}
                </div>
              </div>
            ))}

            <div className="space-y-3 rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <h3 className="text-[14px] font-semibold text-[#18181B]">Media Assets</h3>
              <div>
                <label className="mb-1 block text-[11.5px] text-[#6E6D6A]">Thumbnail Image URL (16:9)</label>
                <input
                  type="text"
                  value={course.thumbnail_url}
                  onChange={(e) => setCourse({ ...course, thumbnail_url: e.target.value })}
                  placeholder="https://..."
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] text-[#6E6D6A]">Promo / Trailer Video URL</label>
                <input
                  type="text"
                  value={course.promo_video_url}
                  onChange={(e) => setCourse({ ...course, promo_video_url: e.target.value })}
                  placeholder="https://...mp4 or YouTube embed"
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: CURRICULUM BUILDER */}
      {tab === "curriculum" && (
        <section className="mt-5 space-y-4">
          <form
            onSubmit={handleAddModule}
            className="flex flex-col gap-2.5 rounded-2xl border border-[#EAE8E3] bg-white p-4 sm:flex-row"
          >
            <input
              type="text"
              value={newModTitle}
              onChange={(e) => setNewModTitle(e.target.value)}
              placeholder="New chapter/module title..."
              className="h-10 flex-1 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13.5px]"
            />
            <input
              type="number"
              min="0"
              value={newModDrip}
              onChange={(e) => setNewModDrip(e.target.value)}
              placeholder="Drip days (0=instant)"
              className="h-10 w-44 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              Add Module
            </button>
          </form>

          {course.modules.map((mod, mIdx) => (
            <div key={mod.id} className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE8E3] pb-3.5">
                {editingModId === mod.id ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={editingModTitle}
                      onChange={(e) => setEditingModTitle(e.target.value)}
                      className="h-9 flex-1 rounded-lg border border-[#18181B] px-3 text-[13.5px]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await updateModuleTitle(mod.id, editingModTitle);
                        setCourse({
                          ...course,
                          modules: course.modules.map((m) =>
                            m.id === mod.id ? { ...m, title: editingModTitle.trim() } : m
                          ),
                        });
                        setEditingModId(null);
                        toast.success("Module renamed.");
                      }}
                      className="rounded-lg bg-[#18181B] p-2 text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8B87]">
                      Chapter {mIdx + 1} · {mod.lessons.length} lessons
                      {mod.drip_days > 0 ? ` · Unlocks Day ${mod.drip_days}` : ""}
                    </p>
                    <h3 className="text-[15.5px] font-semibold text-[#18181B]">{mod.title}</h3>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={mIdx === 0}
                    onClick={() => handleMoveModule(mIdx, -1)}
                    className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={mIdx === course.modules.length - 1}
                    onClick={() => handleMoveModule(mIdx, 1)}
                    className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingModId(mod.id);
                      setEditingModTitle(mod.title);
                    }}
                    className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete module "${mod.title}"?`)) return;
                      await deleteModule(mod.id);
                      setCourse({ ...course, modules: course.modules.filter((m) => m.id !== mod.id) });
                      toast.success("Module deleted.");
                    }}
                    className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A] hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLessonModal({
                        moduleId: mod.id,
                        position: mod.lessons.length,
                        title: "",
                        lessonType: "video",
                        contentMarkdown: "",
                        videoUrl: "",
                        videoKey: "",
                        durationMinutes: "10",
                        isFreePreview: false,
                        isPublished: true,
                        dripDays: "0",
                        attachments: [],
                        quizData: DEFAULT_QUIZ_DATA,
                      })
                    }
                    className="ml-1 inline-flex items-center gap-1 rounded-xl bg-[#18181B] px-3 py-1.5 text-[12px] font-medium text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Lesson
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLessonModal({
                        moduleId: mod.id,
                        position: mod.lessons.length,
                        title: `Module ${mIdx + 1} Quiz`,
                        lessonType: "quiz",
                        contentMarkdown: "Complete this quiz to test your understanding.",
                        videoUrl: "",
                        videoKey: "",
                        durationMinutes: "10",
                        isFreePreview: false,
                        isPublished: true,
                        dripDays: "0",
                        attachments: [],
                        quizData: DEFAULT_QUIZ_DATA,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-[#18181B] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    + Add Quiz
                  </button>
                </div>
              </div>

              <ul className="mt-3 space-y-2">
                {mod.lessons.map((lesson, lIdx) => (
                  <li
                    key={lesson.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      {lesson.lesson_type === "video" ? (
                        <Video className="h-4 w-4 shrink-0 text-[#18181B]" />
                      ) : lesson.lesson_type === "quiz" ? (
                        <HelpCircle className="h-4 w-4 shrink-0 text-[#18181B]" />
                      ) : lesson.lesson_type === "pdf" ? (
                        <Paperclip className="h-4 w-4 shrink-0 text-[#18181B]" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-[#18181B]" />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-[13.5px] font-medium text-[#18181B]">
                            {lesson.title}
                          </p>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] uppercase text-[#6E6D6A]">
                            {lesson.lesson_type}
                          </span>
                          {lesson.is_free_preview && (
                            <span className="rounded-full bg-[#18181B] px-2 py-0.5 text-[10px] text-white">
                              Free Preview
                            </span>
                          )}
                          {!lesson.is_published && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">
                              Draft
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={lIdx === 0}
                        onClick={() => handleMoveLesson(mod.id, lIdx, -1)}
                        className="rounded-lg border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={lIdx === mod.lessons.length - 1}
                        onClick={() => handleMoveLesson(mod.id, lIdx, 1)}
                        className="rounded-lg border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLessonModal({
                            lessonId: lesson.id,
                            moduleId: mod.id,
                            position: lesson.position,
                            title: lesson.title,
                            lessonType: lesson.lesson_type,
                            contentMarkdown: lesson.content_markdown,
                            videoUrl: lesson.mux_playback_id,
                            videoKey: lesson.video_key,
                            durationMinutes: String(Math.round(lesson.duration_seconds / 60)),
                            isFreePreview: lesson.is_free_preview,
                            isPublished: lesson.is_published,
                            dripDays: String(lesson.drip_days),
                            attachments: lesson.attachments,
                            quizData: lesson.quiz_data || DEFAULT_QUIZ_DATA,
                          })
                        }
                        className="rounded-lg border border-[#EAE8E3] bg-white px-2.5 py-1 text-[11.5px] font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Delete "${lesson.title}"?`)) return;
                          await deleteLesson(lesson.id);
                          setCourse({
                            ...course,
                            modules: course.modules.map((m) =>
                              m.id === mod.id
                                ? { ...m, lessons: m.lessons.filter((l) => l.id !== lesson.id) }
                                : m
                            ),
                          });
                          toast.success("Lesson deleted.");
                        }}
                        className="rounded-lg border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A] hover:text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {/* TAB 3: PRICING, ACCESS & ENROLLMENT RULES */}
      {tab === "pricing" && (
        <section className="mt-5 grid gap-5 rounded-2xl border border-[#EAE8E3] bg-white p-6 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Pricing Model</label>
            <select
              value={course.pricing_model}
              onChange={(e) =>
                setCourse({
                  ...course,
                  pricing_model: e.target.value as EditorCourse["pricing_model"],
                })
              }
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            >
              <option value="free">Free (1-click enrollment)</option>
              <option value="one_time">Paid (One-Time)</option>
              <option value="subscription">Subscription</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Currency</label>
            <select
              value={course.currency}
              onChange={(e) => setCourse({ ...course, currency: e.target.value })}
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            >
              <option value="usd">USD ($)</option>
              <option value="inr">INR (₹)</option>
            </select>
          </div>
          {course.pricing_model !== "free" && (
            <>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Regular Price</label>
                <input
                  type="number"
                  min="0"
                  value={Math.round(course.price_cents / 100)}
                  onChange={(e) =>
                    setCourse({ ...course, price_cents: Math.round((Number(e.target.value) || 0) * 100) })
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Discounted / Sale Price (Optional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={course.sale_price_cents !== null ? Math.round(course.sale_price_cents / 100) : ""}
                  onChange={(e) =>
                    setCourse({
                      ...course,
                      sale_price_cents: e.target.value ? Math.round(Number(e.target.value) * 100) : null,
                    })
                  }
                  placeholder="Leave blank for no discount"
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
            </>
          )}
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
              Access Validity (Days — blank = Lifetime)
            </label>
            <input
              type="number"
              min="1"
              value={course.access_duration_days ?? ""}
              onChange={(e) =>
                setCourse({
                  ...course,
                  access_duration_days: e.target.value ? Number(e.target.value) : null,
                })
              }
              placeholder="Lifetime access"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
              Max Student Cap (Optional — for cohorts)
            </label>
            <input
              type="number"
              min="1"
              value={course.enrollment_cap ?? ""}
              onChange={(e) =>
                setCourse({
                  ...course,
                  enrollment_cap: e.target.value ? Number(e.target.value) : null,
                })
              }
              placeholder="Unlimited"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
          </div>
          <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-4 py-3 text-[13px] font-medium sm:col-span-2">
            <span>Enrollment Open (Uncheck to pause new signups while keeping existing students active)</span>
            <input
              type="checkbox"
              checked={course.enrollment_open}
              onChange={(e) => setCourse({ ...course, enrollment_open: e.target.checked })}
              className="h-4 w-4 accent-[#18181B]"
            />
          </label>
        </section>
      )}

      {/* TAB 4: COMPLETION, CERTIFICATES & SEO */}
      {tab === "seo" && (
        <section className="mt-5 grid gap-5 rounded-2xl border border-[#EAE8E3] bg-white p-6 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Completion Rule</label>
            <select
              value={course.completion_rule}
              onChange={(e) =>
                setCourse({
                  ...course,
                  completion_rule: e.target.value as EditorCourse["completion_rule"],
                })
              }
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            >
              <option value="all_lessons">All lessons marked complete</option>
              <option value="all_lessons_plus_quiz">All lessons complete + Final Quiz passed</option>
            </select>
          </div>
          <label className="mt-5 flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-4 py-2.5 text-[13px] font-medium">
            <span>Enable Automatic PDF Certificate</span>
            <input
              type="checkbox"
              checked={course.certificate_enabled}
              onChange={(e) => setCourse({ ...course, certificate_enabled: e.target.checked })}
              className="h-4 w-4 accent-[#18181B]"
            />
          </label>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">SEO Meta Title</label>
            <input
              type="text"
              value={course.seo_title}
              onChange={(e) => setCourse({ ...course, seo_title: e.target.value })}
              placeholder={course.title}
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">OpenGraph Image URL</label>
            <input
              type="text"
              value={course.og_image_url}
              onChange={(e) => setCourse({ ...course, og_image_url: e.target.value })}
              placeholder="https://..."
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[12px] font-medium text-[#52524E]">SEO Meta Description</label>
            <textarea
              rows={2}
              value={course.seo_description}
              onChange={(e) => setCourse({ ...course, seo_description: e.target.value })}
              placeholder={course.subtitle}
              className="w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] p-3 text-[13px]"
            />
          </div>
        </section>
      )}

      {/* TAB 5: Q&A, REVIEWS & CERTIFICATE (INTEGRATED PER-COURSE) */}
      {tab === "community" && (
        <section className="mt-5 space-y-5">
          {/* Certificate Designer for this course */}
          {cert && (
            <div className="grid gap-5 rounded-2xl border border-[#EAE8E3] bg-white p-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-6">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
                  <Award className="h-4 w-4" />
                  Completion Certificate Settings
                </h2>
                <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5 text-[12.5px]">
                  <span>Auto-issue certificate on 100% completion</span>
                  <input
                    type="checkbox"
                    checked={cert.auto_issue}
                    onChange={(e) => setCert({ ...cert, auto_issue: e.target.checked })}
                    className="accent-[#18181B]"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5 text-[12.5px]">
                  <span>Include QR &amp; Verification ID</span>
                  <input
                    type="checkbox"
                    checked={cert.enable_qr_verification}
                    onChange={(e) =>
                      setCert({ ...cert, enable_qr_verification: e.target.checked })
                    }
                    className="accent-[#18181B]"
                  />
                </label>
                <input
                  type="text"
                  value={cert.org_name}
                  onChange={(e) => setCert({ ...cert, org_name: e.target.value })}
                  placeholder="Academy / Organization Name"
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
                />
                <input
                  type="text"
                  value={cert.signature_url || ""}
                  onChange={(e) => setCert({ ...cert, signature_url: e.target.value })}
                  placeholder="Founder Signature Image URL (optional)"
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await saveCertificateSettings(cert);
                    toast.success("Certificate settings saved!");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-[12.5px] font-medium text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Certificate
                </button>
              </div>
              <div className="flex items-center justify-center lg:col-span-6">
                <div className="w-full rounded-2xl border-4 border-double border-[#18181B] bg-[#F7F6F3] p-6 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6E6D6A]">
                    {cert.org_name}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-[#18181B]">
                    Certificate of Completion
                  </p>
                  <p className="mt-2 text-[12.5px] font-medium text-[#3F3F46]">{course.title}</p>
                </div>
              </div>
            </div>
          )}

          {/* Course Lesson Q&A */}
          <div className="rounded-2xl border border-[#EAE8E3] bg-white p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <MessageSquare className="h-4 w-4" />
              Course Lesson Q&amp;A ({questions.length})
            </h2>
            {questions.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[#8C8B87]">
                No student questions on this course&apos;s lessons yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {questions.map((q) => (
                  <div key={q.id} className="rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[12.5px] font-semibold text-[#18181B]">
                        {q.student_email} {q.is_pinned && "· Pinned"}
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await togglePinQuestion(q.id, !q.is_pinned);
                            load();
                          }}
                          className="rounded-lg border border-[#EAE8E3] bg-white p-1.5"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteLessonQuestion(q.id);
                            load();
                          }}
                          className="rounded-lg border border-[#EAE8E3] bg-white p-1.5 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-[13px] text-[#18181B]">{q.question_text}</p>
                    {q.reply_text ? (
                      <p className="mt-2 rounded-lg bg-white p-2.5 text-[12.5px]">
                        <strong>Instructor:</strong> {q.reply_text}
                      </p>
                    ) : (
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={replyDrafts[q.id] || ""}
                          onChange={(e) => setReplyDrafts({ ...replyDrafts, [q.id]: e.target.value })}
                          placeholder="Reply to student..."
                          className="h-9 flex-1 rounded-xl border border-[#E5E3DC] bg-white px-3 text-[12.5px]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!replyDrafts[q.id]?.trim()) return;
                            await replyLessonQuestion(q.id, replyDrafts[q.id]);
                            toast.success("Reply posted!");
                            load();
                          }}
                          className="rounded-xl bg-[#18181B] px-3.5 text-[12px] font-medium text-white"
                        >
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Course Reviews Moderation */}
          <div className="rounded-2xl border border-[#EAE8E3] bg-white p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <Star className="h-4 w-4" />
              Course Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[#8C8B87]">
                No reviews for this course yet.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#EAE8E3]">
                {reviews.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-[13px] font-semibold text-[#18181B]">
                        {r.student_name} · {"★".repeat(r.rating)}
                      </p>
                      <p className="text-[12.5px] text-[#6E6D6A]">{r.review_text}</p>
                    </div>
                    <div className="flex gap-1.5">
                      {(["approved", "featured", "hidden"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            await updateReviewStatus(r.id, st);
                            toast.success(`Review marked ${st}.`);
                            load();
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize ${
                            r.status === st
                              ? "bg-[#18181B] text-white"
                              : "border border-[#EAE8E3] bg-white text-[#6E6D6A]"
                          }`}
                        >
                          {r.status === st && <CheckCircle2 className="h-3 w-3" />}
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* LESSON DRAWER / MODAL */}
      {lessonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#EAE8E3] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#18181B]">
                {lessonModal.lessonId ? "Edit Lesson" : "Add Lesson"}
              </h2>
              <button
                type="button"
                onClick={() => setLessonModal(null)}
                className="rounded-lg p-1.5 text-[#6E6D6A] hover:bg-[#F5F4F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLesson} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Lesson Title</label>
                  <input
                    type="text"
                    required
                    value={lessonModal.title}
                    onChange={(e) => setLessonModal({ ...lessonModal, title: e.target.value })}
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Type</label>
                  <select
                    value={lessonModal.lessonType}
                    onChange={(e) =>
                      setLessonModal({
                        ...lessonModal,
                        lessonType: e.target.value as EditorLesson["lesson_type"],
                      })
                    }
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[13px]"
                  >
                    <option value="video">Video</option>
                    <option value="article">Article / Text</option>
                    <option value="pdf">PDF / Resource</option>
                    <option value="quiz">Quiz</option>
                  </select>
                </div>
              </div>

              {lessonModal.lessonType === "quiz" ? (
                <div className="space-y-3 rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] font-semibold text-[#18181B]">
                      Inline Quiz Builder ({lessonModal.quizData.questions.length} questions)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setLessonModal({
                          ...lessonModal,
                          quizData: {
                            ...lessonModal.quizData,
                            questions: [
                              ...lessonModal.quizData.questions,
                              {
                                prompt: "",
                                options: ["Option A", "Option B", "Option C", "Option D"],
                                correctIndex: 0,
                              },
                            ],
                          },
                        })
                      }
                      className="rounded-lg bg-[#18181B] px-2.5 py-1 text-[11.5px] font-medium text-white"
                    >
                      + Add Question
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#6E6D6A]">Passing Score (%)</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={lessonModal.quizData.passingPct}
                        onChange={(e) =>
                          setLessonModal({
                            ...lessonModal,
                            quizData: {
                              ...lessonModal.quizData,
                              passingPct: Number(e.target.value) || 75,
                            },
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#E5E3DC] bg-white px-2.5 text-[12.5px]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#6E6D6A]">Time Limit (mins)</label>
                      <input
                        type="number"
                        min="1"
                        value={lessonModal.quizData.timeLimitMins}
                        onChange={(e) =>
                          setLessonModal({
                            ...lessonModal,
                            quizData: {
                              ...lessonModal.quizData,
                              timeLimitMins: Number(e.target.value) || 10,
                            },
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#E5E3DC] bg-white px-2.5 text-[12.5px]"
                      />
                    </div>
                  </div>

                  {lessonModal.quizData.questions.map((q, qIdx) => (
                    <div key={qIdx} className="space-y-2 rounded-xl border border-[#EAE8E3] bg-white p-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={q.prompt}
                          onChange={(e) => {
                            const qs = [...lessonModal.quizData.questions];
                            qs[qIdx] = { ...q, prompt: e.target.value };
                            setLessonModal({
                              ...lessonModal,
                              quizData: { ...lessonModal.quizData, questions: qs },
                            });
                          }}
                          placeholder={`Question ${qIdx + 1} prompt...`}
                          className="h-8 flex-1 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[12.5px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setLessonModal({
                              ...lessonModal,
                              quizData: {
                                ...lessonModal.quizData,
                                questions: lessonModal.quizData.questions.filter((_, i) => i !== qIdx),
                              },
                            })
                          }
                          className="text-[11px] text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={q.correctIndex === oIdx}
                              onChange={() => {
                                const qs = [...lessonModal.quizData.questions];
                                qs[qIdx] = { ...q, correctIndex: oIdx };
                                setLessonModal({
                                  ...lessonModal,
                                  quizData: { ...lessonModal.quizData, questions: qs },
                                });
                              }}
                              title="Mark as correct answer"
                              className="accent-[#18181B]"
                            />
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const qs = [...lessonModal.quizData.questions];
                                const opts = [...q.options];
                                opts[oIdx] = e.target.value;
                                qs[qIdx] = { ...q, options: opts };
                                setLessonModal({
                                  ...lessonModal,
                                  quizData: { ...lessonModal.quizData, questions: qs },
                                });
                              }}
                              className="h-8 flex-1 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] px-2 text-[12px]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                    Video URL (MP4 / YouTube Embed / Vimeo) or R2 Key
                  </label>
                  <input
                    type="text"
                    value={lessonModal.videoUrl}
                    onChange={(e) => setLessonModal({ ...lessonModal, videoUrl: e.target.value })}
                    placeholder="https://...mp4 or https://www.youtube.com/embed/..."
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Lesson Notes / Rich Summary
                </label>
                <textarea
                  rows={3}
                  value={lessonModal.contentMarkdown}
                  onChange={(e) =>
                    setLessonModal({ ...lessonModal, contentMarkdown: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] p-3 text-[13px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Duration (mins)</label>
                  <input
                    type="number"
                    min="0"
                    value={lessonModal.durationMinutes}
                    onChange={(e) =>
                      setLessonModal({ ...lessonModal, durationMinutes: e.target.value })
                    }
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                    Drip Unlock (Days)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={lessonModal.dripDays}
                    onChange={(e) => setLessonModal({ ...lessonModal, dripDays: e.target.value })}
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3 py-2.5 text-[12.5px]">
                  <input
                    type="checkbox"
                    checked={lessonModal.isFreePreview}
                    onChange={(e) =>
                      setLessonModal({ ...lessonModal, isFreePreview: e.target.checked })
                    }
                    className="accent-[#18181B]"
                  />
                  Free Preview
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3 py-2.5 text-[12.5px]">
                  <input
                    type="checkbox"
                    checked={lessonModal.isPublished}
                    onChange={(e) =>
                      setLessonModal({ ...lessonModal, isPublished: e.target.checked })
                    }
                    className="accent-[#18181B]"
                  />
                  Published (Visible)
                </label>
              </div>

              {/* Attachments */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-medium text-[#52524E]">
                    Downloadable Attachments (PDF / ZIP)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setLessonModal({
                        ...lessonModal,
                        attachments: [...lessonModal.attachments, { name: "", url: "" }],
                      })
                    }
                    className="text-[11.5px] font-medium text-[#18181B] hover:underline"
                  >
                    + Add File Link
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {lessonModal.attachments.map((att, idx) => (
                    <div key={idx} className="grid grid-cols-5 gap-2">
                      <input
                        type="text"
                        placeholder="File name"
                        value={att.name}
                        onChange={(e) => {
                          const next = [...lessonModal.attachments];
                          next[idx] = { ...att, name: e.target.value };
                          setLessonModal({ ...lessonModal, attachments: next });
                        }}
                        className="col-span-2 h-9 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[12px]"
                      />
                      <input
                        type="text"
                        placeholder="https://..."
                        value={att.url}
                        onChange={(e) => {
                          const next = [...lessonModal.attachments];
                          next[idx] = { ...att, url: e.target.value };
                          setLessonModal({ ...lessonModal, attachments: next });
                        }}
                        className="col-span-2 h-9 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setLessonModal({
                            ...lessonModal,
                            attachments: lessonModal.attachments.filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded-lg border border-[#EAE8E3] text-[11px] text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLessonModal(null)}
                  className="rounded-xl border border-[#EAE8E3] px-4 py-2 text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLesson}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2 text-[13px] font-medium text-white"
                >
                  {savingLesson && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Lesson
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Eye,
  FolderKanban,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import {
  createCourseWithFirstLesson,
  type DbAcademy,
  deleteCourse,
  fetchInstructorCourses,
  getCurrentUser,
  getOrCreateDefaultAcademy,
  updateCoursePublishStatus,
} from "@/lib/lms-db";
import { duplicateFullCourse } from "@/lib/course-editor-db";
import { logAdminAction } from "@/lib/admin-db";

export default function AdminCoursesCatalogPage() {
  const [academy, setAcademy] = useState<DbAcademy | null>(null);
  const [actorEmail, setActorEmail] = useState("");
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Published" | "Draft">("all");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [price, setPrice] = useState("99");
  const [firstLessonTitle, setFirstLessonTitle] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getCurrentUser();
      if (!user) return;
      setActorEmail(user.email || "");
      const acad = await getOrCreateDefaultAcademy(
        user.id,
        user.email || "",
        (user.user_metadata?.full_name as string) || undefined
      );
      setAcademy(acad);
      setCourses(await fetchInstructorCourses(acad.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load courses");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!academy || !title.trim()) return;
    setSaving(true);
    try {
      const created = await createCourseWithFirstLesson({
        academyId: academy.id,
        title,
        description: subtitle,
        priceUsd: Number(price) || 0,
        firstLessonTitle,
      });
      setCourses((prev) => [created, ...prev]);
      await logAdminAction(academy.id, actorEmail, "Created course", created.title).catch(() => {});
      setShowCreate(false);
      setTitle("");
      setSubtitle("");
      setPrice("99");
      setFirstLessonTitle("");
      toast.success("Course created in Supabase!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicate(course: CourseItem) {
    try {
      await duplicateFullCourse(course.id);
      if (academy) {
        await logAdminAction(academy.id, actorEmail, "Cloned course + curriculum", course.title).catch(
          () => {}
        );
      }
      toast.success("Cloned entire course, modules & lessons as Draft!");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Duplicate failed");
    }
  }

  async function handleTogglePublish(course: CourseItem) {
    const next = course.status !== "Published";
    try {
      await updateCoursePublishStatus(course.id, next);
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, status: next ? "Published" : "Draft" } : c))
      );
      toast.success(next ? "Course published!" : "Moved to Draft.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function handleDelete(course: CourseItem) {
    if (!window.confirm(`Delete "${course.title}" and all its modules & lessons permanently?`)) return;
    try {
      await deleteCourse(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      toast.success("Course deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const filtered = courses.filter((c) => {
    const matchQ = !query.trim() || c.title.toLowerCase().includes(query.toLowerCase());
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    const matchPrice =
      priceFilter === "all" || (priceFilter === "free" ? c.price === 0 : c.price > 0);
    return matchQ && matchStatus && matchPrice;
  });

  return (
    <AppShell role="instructor" breadcrumb="Courses & Curriculum">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
            Courses &amp; Curriculum
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
            Filter, clone cohort batches, preview as a student, or open the 4-tab Course Editor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#27272A]"
        >
          <Plus className="h-4 w-4" />
          New Course
        </button>
      </div>

      <section className="mt-6 rounded-2xl border border-[#EAE8E3] bg-white p-5">
        {/* Search & Filter Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE8E3] pb-4">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses..."
              className="h-9 w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] pl-9 pr-3 text-[13px] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "Published", "Draft"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                  statusFilter === st
                    ? "bg-[#18181B] text-white"
                    : "bg-[#F5F4F0] text-[#6E6D6A] hover:text-[#18181B]"
                }`}
              >
                {st === "all" ? "All Status" : st}
              </button>
            ))}

            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as "all" | "free" | "paid")}
              className="h-8 rounded-lg border border-[#EAE8E3] bg-[#F7F6F3] px-2.5 text-[12px] text-[#18181B]"
            >
              <option value="all">All Prices</option>
              <option value="free">Free Only</option>
              <option value="paid">Paid Only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-[#6E6D6A]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading courses...
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#8C8B87]">
            No courses match these filters.
          </p>
        ) : (
          <div className="divide-y divide-[#EAE8E3]">
            {filtered.map((course) => (
              <div
                key={course.id}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-xl border border-[#EAE8E3] bg-[#F5F4F0] text-xs font-semibold text-[#18181B]">
                    {course.title.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[14.5px] font-semibold text-[#18181B]">
                        {course.title}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                          course.status === "Published"
                            ? "bg-[#18181B] text-white"
                            : "bg-[#EFECE6] text-[#6E6D6A]"
                        }`}
                      >
                        {course.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#6E6D6A]">
                      {course.price === 0 ? "Free" : `$${course.price}`} · {course.modules.length}{" "}
                      chapters · {course.modules.reduce((s, m) => s + m.lessons.length, 0)} lessons ·
                      /{course.slug}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/courses/${course.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A]"
                  >
                    <FolderKanban className="h-3.5 w-3.5" />
                    Edit Course
                  </Link>
                  <Link
                    href={`/learn/${course.slug}`}
                    title="Preview as Student"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAE8E3] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(course)}
                    className="rounded-xl border border-[#EAE8E3] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
                  >
                    {course.status === "Published" ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(course)}
                    title="Duplicate Course + Curriculum"
                    className="rounded-xl border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A] hover:bg-[#F7F6F3] hover:text-[#18181B]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(course)}
                    title="Delete Course"
                    className="rounded-xl border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-3xl border border-[#EAE8E3] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#18181B]">Create New Course</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-[#6E6D6A] hover:bg-[#F5F4F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-[12.5px] font-medium text-[#3F3F46]">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-medium text-[#3F3F46]">Description</label>
                <textarea
                  rows={2}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] p-3 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12.5px] font-medium text-[#3F3F46]">Price (USD)</label>
                  <input
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-medium text-[#3F3F46]">First Lesson</label>
                  <input
                    type="text"
                    value={firstLessonTitle}
                    onChange={(e) => setFirstLessonTitle(e.target.value)}
                    placeholder="Welcome"
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13.5px]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-[#EAE8E3] px-4 py-2 text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2 text-[13px] font-medium text-white"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  Loader2,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell, KpiCard } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import { getCurrentUser } from "@/lib/lms-db";
import {
  fetchStudentLearningState,
  fetchStudentProfile,
  type StudentEnrollment,
  updateStudentProfile,
} from "@/lib/student-db";

export default function StudentMyLearningDashboard() {
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [welcomeName, setWelcomeName] = useState("");
  const [enrolledCourses, setEnrolledCourses] = useState<
    (CourseItem & { enrollment: StudentEnrollment })[]
  >([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [filterTab, setFilterTab] = useState<"all" | "in_progress" | "completed">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!user) return;
        setUserId(user.id);

        const [profile, state] = await Promise.all([
          fetchStudentProfile(user.id),
          fetchStudentLearningState(user.id),
        ]);

        const displayName = profile?.full_name?.trim() || "";
        setUserName(displayName || user.email?.split("@")[0] || "Builder");
        if (!displayName) {
          setShowWelcomeModal(true);
        }
        setEnrolledCourses(state.enrolledCourses);
        setCompletedCount(state.completedIds.length);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSaveWelcomeName(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !welcomeName.trim()) return;
    try {
      await updateStudentProfile(userId, welcomeName, "");
      setUserName(welcomeName.trim());
      setShowWelcomeModal(false);
      toast.success("Profile updated! This name will appear on your certificates.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save name");
    }
  }

  const completedCourses = enrolledCourses.filter((c) => c.progress === 100);
  const recentCourse = enrolledCourses.find((c) => c.progress < 100) || enrolledCourses[0];
  const nextLesson = recentCourse
    ? recentCourse.modules.flatMap((m) => m.lessons).find((l) => !l.completed) ||
      recentCourse.modules.flatMap((m) => m.lessons)[0]
    : null;

  const filtered = enrolledCourses.filter((c) => {
    if (filterTab === "completed") return c.progress === 100;
    if (filterTab === "in_progress") return c.progress < 100;
    return true;
  });

  return (
    <AppShell role="student" breadcrumb="My Learning">
      <div>
        <p className="text-[13px] text-[#6E6D6A]">Welcome back, {userName} 👋</p>
        <h1 className="mt-0.5 text-[28px] font-semibold tracking-tight text-[#18181B]">
          My Learning
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
          Pick up right where you left off and track your completion progress.
        </p>
      </div>

      {/* Quick Stats Strip */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Courses Enrolled"
          value={String(enrolledCourses.length)}
          delta="Active access"
          fillRatio={Math.min(1, enrolledCourses.length / 5)}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <KpiCard
          label="Lessons Completed"
          value={String(completedCount)}
          delta="Synced to Supabase"
          fillRatio={Math.min(1, completedCount / 20)}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Certificates Earned"
          value={String(completedCourses.length)}
          delta="Unlocks at 100%"
          fillRatio={enrolledCourses.length ? completedCourses.length / enrolledCourses.length : 0}
          icon={<Award className="h-4 w-4" />}
        />
        <KpiCard
          label="Learning Streak"
          value={completedCount > 0 ? "1d" : "0d"}
          delta="Keep shipping daily"
          fillRatio={completedCount > 0 ? 0.35 : 0}
          icon={<Flame className="h-4 w-4" />}
        />
      </section>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-[13.5px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your learning dashboard...
        </div>
      ) : enrolledCourses.length === 0 ? (
        /* Friendly Empty-State Redirect Banner */
        <section className="mt-6 rounded-3xl border border-[#EAE8E3] bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F4F0] text-[#18181B]">
            <Compass className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-[#18181B]">
            Ready to start your first course?
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-[#6E6D6A]">
            You haven&apos;t enrolled in any courses yet. Browse the catalog to preview free lessons
            and start building today.
          </p>
          <Link
            href="/courses"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-[13.5px] font-medium text-white hover:bg-[#27272A]"
          >
            Explore Courses
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      ) : (
        <>
          {/* Continue Learning Hero Card */}
          {recentCourse && (
            <section className="mt-6 rounded-3xl border border-[#18181B] bg-[#18181B] p-6 text-white sm:p-7">
              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                <div>
                  <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90">
                    Continue Learning · {recentCourse.progress}% complete
                  </span>
                  <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                    {recentCourse.title}
                  </h2>
                  {nextLesson && (
                    <p className="mt-1 text-[13.5px] text-white/75">
                      Up next: {nextLesson.title} ({nextLesson.duration})
                    </p>
                  )}
                </div>

                <Link
                  href={`/learn/${recentCourse.slug}`}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-[13.5px] font-semibold text-[#18181B] transition hover:bg-[#F5F4F0]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {nextLesson ? `Resume: ${nextLesson.title.slice(0, 26)}` : "Open Player"}
                </Link>
              </div>
            </section>
          )}

          {/* My Courses Grid with Tabs */}
          <section className="mt-6 rounded-2xl border border-[#EAE8E3] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE8E3] pb-4">
              <div className="flex gap-2">
                {(
                  [
                    { id: "all", label: `All Courses (${enrolledCourses.length})` },
                    {
                      id: "in_progress",
                      label: `In Progress (${enrolledCourses.length - completedCourses.length})`,
                    },
                    { id: "completed", label: `Completed (${completedCourses.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilterTab(t.id)}
                    className={`rounded-xl px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                      filterTab === t.id
                        ? "bg-[#18181B] text-white"
                        : "bg-[#F5F4F0] text-[#6E6D6A] hover:text-[#18181B]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <Link href="/courses" className="text-[12.5px] font-medium text-[#6E6D6A] hover:text-[#18181B]">
                Browse more courses →
              </Link>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((course) => (
                <article
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-[#18181B]">
                        {course.progress === 100 ? "Completed" : "In Progress"}
                      </span>
                      {course.enrollment.expires_at && (
                        <span className="text-[#6E6D6A]">
                          Expires {new Date(course.enrollment.expires_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-[16px] font-semibold text-[#18181B]">{course.title}</h3>
                    <div className="mt-4">
                      <div className="flex justify-between text-[11.5px] text-[#6E6D6A]">
                        <span>Progress</span>
                        <span className="font-semibold text-[#18181B]">{course.progress}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#E5E3DC]">
                        <div
                          className="h-full rounded-full bg-[#18181B]"
                          style={{ width: `${course.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/learn/${course.slug}`}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] py-2.5 text-[13px] font-medium text-white hover:bg-[#27272A]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {course.progress === 0 ? "Start Course" : "Continue Learning"}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {/* First-Time Welcome Name Modal (for Certificates) */}
      {showWelcomeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-[#EAE8E3] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-semibold text-[#18181B]">Welcome to CourseForge 👋</h2>
            <p className="mt-1 text-[13px] text-[#6E6D6A]">
              Enter your full name—this will appear on your verified completion certificates.
            </p>
            <form onSubmit={handleSaveWelcomeName} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={welcomeName}
                onChange={(e) => setWelcomeName(e.target.value)}
                placeholder="Your Full Legal Name"
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13.5px] focus:border-[#18181B] focus:bg-white focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWelcomeModal(false)}
                  className="rounded-xl border border-[#EAE8E3] px-4 py-2 text-[13px]"
                >
                  Skip for now
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#18181B] px-5 py-2 text-[13px] font-medium text-white"
                >
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

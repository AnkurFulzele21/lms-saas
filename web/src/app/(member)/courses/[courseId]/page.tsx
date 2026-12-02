"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Play,
  Star,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import { fetchCourseById, getCurrentUser } from "@/lib/lms-db";
import {
  enrollStudentInCourse,
  fetchApprovedReviewsForCourse,
  fetchStudentEnrollments,
  validateCouponCode,
} from "@/lib/student-db";

export default function CourseSalesDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = use(params);
  const router = useRouter();

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [reviews, setReviews] = useState<
    { id: string; student_name: string; rating: number; review_text: string }[]
  >([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountCents: number;
  } | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [dbCourse, user] = await Promise.all([fetchCourseById(courseId), getCurrentUser()]);
        setCourse(dbCourse);
        if (user) {
          setUserId(user.id);
          if (dbCourse) {
            const enrolls = await fetchStudentEnrollments(user.id);
            setIsEnrolled(enrolls.some((e) => e.course_id === dbCourse.id));
          }
        }
        if (dbCourse) {
          setReviews(await fetchApprovedReviewsForCourse(dbCourse.id));
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [courseId]);

  if (loading) {
    return (
      <AppShell role="student" breadcrumb="Course Details">
        <div className="flex items-center justify-center gap-2 py-24 text-[13.5px] text-[#6E6D6A]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading course...
        </div>
      </AppShell>
    );
  }

  if (!course) {
    return (
      <AppShell role="student" breadcrumb="Not Found">
        <div className="rounded-2xl border border-[#EAE8E3] bg-white p-12 text-center">
          <p className="text-lg font-semibold text-[#18181B]">Course not found</p>
          <Link
            href="/courses"
            className="mt-4 inline-flex rounded-xl bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white"
          >
            Back to Catalog
          </Link>
        </div>
      </AppShell>
    );
  }

  const priceCents = course.price * 100;
  const discountCents = appliedCoupon?.discountCents || 0;
  const finalPrice = Math.max(0, (priceCents - discountCents) / 100);
  const totalLessons = course.modules.reduce((s, m) => s + m.lessons.length, 0);

  async function handleApplyCoupon() {
    if (!couponInput.trim() || !course) return;
    const found = await validateCouponCode(couponInput, course.id);
    if (!found) {
      toast.error("Invalid or expired coupon code.");
      setAppliedCoupon(null);
      return;
    }
    const disc =
      found.discount_type === "percent"
        ? Math.round((priceCents * found.discount_value) / 100)
        : found.discount_value * 100;
    setAppliedCoupon({ code: found.code, discountCents: Math.min(priceCents, disc) });
    toast.success(`Coupon ${found.code} applied!`);
  }

  async function handleEnroll() {
    if (!course) return;
    if (!userId) {
      router.push(`/login?next=/courses/${course.slug}`);
      return;
    }

    // Paid courses redirect straight to the dedicated Checkout / Payment page
    if (finalPrice > 0) {
      const qs = appliedCoupon ? `?coupon=${encodeURIComponent(appliedCoupon.code)}` : "";
      router.push(`/checkout/${course.slug}${qs}`);
      return;
    }

    // Free course (or 100% off coupon): unlock directly and launch player
    setEnrolling(true);
    try {
      await enrollStudentInCourse({ userId, courseId: course.id, priceCents, discountCents });
      toast.success("Enrolled for free! Launching Course Player...");
      router.push(`/learn/${course.slug}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not enroll");
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <AppShell role="student" breadcrumb={course.title}>
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Course Details + Curriculum Preview */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-3xl border border-[#EAE8E3] bg-white p-6 sm:p-8">
            <Link href="/courses" className="text-[12px] font-medium text-[#6E6D6A] hover:text-[#18181B]">
              ← Back to Catalog
            </Link>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#18181B]">
              {course.title}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#6E6D6A]">{course.subtitle}</p>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-[12.5px] text-[#6E6D6A]">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-[#18181B]" />
                {course.modules.length} modules · {totalLessons} lessons
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#18181B]" />
                {course.totalDuration} total
              </span>
            </div>
          </div>

          {/* Curriculum Preview Accordion */}
          <div className="rounded-3xl border border-[#EAE8E3] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#18181B]">Course Curriculum</h2>
            <p className="mt-0.5 text-[12.5px] text-[#6E6D6A]">
              Preview free sample lessons or enroll to unlock the complete curriculum.
            </p>

            <div className="mt-4 space-y-4">
              {course.modules.map((mod, idx) => (
                <div key={mod.id} className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8B87]">
                    Module {idx + 1} · {mod.lessons.length} lessons
                  </p>
                  <h3 className="text-[14.5px] font-semibold text-[#18181B]">{mod.title}</h3>
                  <ul className="mt-3 space-y-2">
                    {mod.lessons.map((lesson) => (
                      <li
                        key={lesson.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-[13px]"
                      >
                        <span className="flex items-center gap-2 font-medium text-[#18181B]">
                          {lesson.isFreePreview || isEnrolled ? (
                            <Play className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-[#8C8B87]" />
                          )}
                          {lesson.title}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11.5px] text-[#6E6D6A]">{lesson.duration}</span>
                          {lesson.isFreePreview && !isEnrolled && (
                            <Link
                              href={`/learn/${course.slug}`}
                              className="rounded-full bg-[#18181B] px-2.5 py-0.5 text-[10.5px] font-medium text-white"
                            >
                              Free Preview
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Verified Reviews */}
          {reviews.length > 0 && (
            <div className="rounded-3xl border border-[#EAE8E3] bg-white p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-[#18181B]">
                <Star className="h-4 w-4" />
                Verified Student Reviews
              </h2>
              <div className="mt-4 space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                    <p className="text-[13px] font-semibold text-[#18181B]">
                      {r.student_name} · {"★".repeat(r.rating)}
                    </p>
                    <p className="mt-1 text-[13px] text-[#52524E]">{r.review_text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sticky Checkout / Enroll Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-6 rounded-3xl border border-[#18181B] bg-white p-6 shadow-[0_18px_48px_-24px_rgba(24,24,27,0.2)]">
            {isEnrolled ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F4F0] px-3 py-1 text-[11.5px] font-medium text-[#18181B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  You&apos;re Enrolled
                </span>
                <p className="mt-3 text-[13.5px] text-[#6E6D6A]">
                  Jump directly into the course player to continue your lessons.
                </p>
                <Link
                  href={`/learn/${course.slug}`}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] py-3 text-[13.5px] font-medium text-white hover:bg-[#27272A]"
                >
                  Go to Course Player
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <>
                <p className="text-[12px] font-medium uppercase tracking-wider text-[#6E6D6A]">
                  One-time access
                </p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tabular-nums text-[#18181B]">
                    {finalPrice === 0 ? "Free" : `$${finalPrice.toFixed(0)}`}
                  </span>
                  {appliedCoupon && (
                    <span className="text-sm text-[#8C8B87] line-through">${course.price}</span>
                  )}
                </div>

                {/* Coupon Code Input */}
                {course.price > 0 && (
                  <div className="mt-4 flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8B87]" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Promo code"
                        className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] pl-8 pr-3 text-[12.5px] uppercase focus:border-[#18181B] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3 text-[12px] font-medium text-[#18181B] hover:bg-[#EFECE6]"
                    >
                      Apply
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={enrolling}
                  onClick={handleEnroll}
                  className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[13.5px] font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
                >
                  {enrolling && <Loader2 className="h-4 w-4 animate-spin" />}
                  {finalPrice === 0 ? "Enroll for Free" : `Enroll Now ($${finalPrice.toFixed(0)})`}
                </button>

                <ul className="mt-5 space-y-2 border-t border-[#EAE8E3] pt-4 text-[12.5px] text-[#52524E]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
                    Full lifetime access to {totalLessons} lessons
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
                    Verified certificate upon 100% completion
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
                    Direct lesson Q&amp;A with instructor
                  </li>
                </ul>
              </>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Loader2, Search } from "lucide-react";
import { AppShell } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import { fetchPublishedCatalog } from "@/lib/lms-db";

export default function StudentCourseCatalogPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [query, setQuery] = useState("");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPublishedCatalog()
      .then(setCourses)
      .finally(() => setLoading(false));
  }, []);

  const filtered = courses.filter((c) => {
    const matchPrice =
      priceFilter === "all" || (priceFilter === "free" ? c.price === 0 : c.price > 0);
    const matchQuery =
      !query.trim() ||
      c.title.toLowerCase().includes(query.toLowerCase()) ||
      c.subtitle.toLowerCase().includes(query.toLowerCase());
    return matchPrice && matchQuery;
  });

  return (
    <AppShell role="student" breadcrumb="Explore Courses">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">Explore Courses</h1>
        <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
          Browse all published courses, preview free lessons, and enroll instantly.
        </p>
      </div>

      <section className="mt-6 rounded-2xl border border-[#EAE8E3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE8E3] pb-4">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses..."
              className="h-9 w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] pl-9 pr-3 text-[13px] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5">
            {(["all", "free", "paid"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPriceFilter(f)}
                className={`rounded-xl px-3.5 py-1.5 text-[12.5px] font-medium capitalize ${
                  priceFilter === f
                    ? "bg-[#18181B] text-white"
                    : "bg-[#F5F4F0] text-[#6E6D6A] hover:text-[#18181B]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-[#6E6D6A]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading course catalog...
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-[13.5px] text-[#8C8B87]">
            No published courses match your filters.
          </p>
        ) : (
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((course) => {
              const lessonCount = course.modules.reduce((s, m) => s + m.lessons.length, 0);
              return (
                <article
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-5 transition hover:bg-white"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#52524E]">
                        {course.price === 0 ? "Free" : "Paid Course"}
                      </span>
                      <span className="text-[15px] font-semibold tabular-nums text-[#18181B]">
                        {course.price === 0 ? "Free" : `$${course.price}`}
                      </span>
                    </div>
                    <h2 className="mt-3 text-[16.5px] font-semibold text-[#18181B]">
                      {course.title}
                    </h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6D6A]">
                      {course.subtitle}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#EAE8E3] pt-4">
                    <div className="flex items-center justify-between text-[12px] text-[#6E6D6A]">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" />
                        {lessonCount} lessons
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {course.totalDuration}
                      </span>
                    </div>
                    <Link
                      href={`/courses/${course.slug}`}
                      className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] py-2.5 text-[13px] font-medium text-white hover:bg-[#27272A]"
                    >
                      View Course Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}

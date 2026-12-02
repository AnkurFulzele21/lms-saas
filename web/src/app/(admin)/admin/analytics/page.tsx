"use client";

import { useEffect, useState } from "react";
import { BarChart3, HardDrive, Loader2 } from "lucide-react";
import { AppShell } from "@/components/lms/AppShell";
import { createClient } from "@/lib/supabase/client";
import type { CourseItem } from "@/lib/lms-data";
import {
  fetchInstructorCourses,
  getCurrentUser,
  getOrCreateDefaultAcademy,
} from "@/lib/lms-db";

export default function AdminAnalyticsDropoffPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [completionMap, setCompletionMap] = useState<Record<string, number>>({});
  const [totalLearners, setTotalLearners] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!user) return;
        const acad = await getOrCreateDefaultAcademy(
          user.id,
          user.email || "",
          (user.user_metadata?.full_name as string) || undefined
        );
        const list = await fetchInstructorCourses(acad.id);
        setCourses(list);
        if (list[0]) setSelectedCourseId(list[0].id);

        const supabase = createClient();
        const { data: progRows } = await supabase
          .from("lesson_progress")
          .select("lesson_id, user_id, is_completed")
          .eq("is_completed", true);

        const counts: Record<string, number> = {};
        const users = new Set<string>();
        for (const r of progRows ?? []) {
          counts[r.lesson_id] = (counts[r.lesson_id] || 0) + 1;
          users.add(r.user_id);
        }
        setCompletionMap(counts);
        setTotalLearners(users.size);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];
  const lessons = selectedCourse ? selectedCourse.modules.flatMap((m) => m.lessons) : [];
  const denom = Math.max(1, totalLearners);

  return (
    <AppShell role="instructor" breadcrumb="Advanced Analytics & Telemetry">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
            Lesson Drop-Off Funnel &amp; Storage
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
            Spot exactly which lessons students complete and where they drop off.
          </p>
        </div>

        {courses.length > 0 && (
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="h-10 rounded-xl border border-[#EAE8E3] bg-white px-3.5 text-[13px] font-medium"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Computing telemetry...
        </div>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#EAE8E3] bg-white p-6 lg:col-span-8">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <BarChart3 className="h-4 w-4" />
              Lesson Completion Funnel ({totalLearners} active learners)
            </h2>

            {lessons.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-[#8C8B87]">
                No lessons in this course yet.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {lessons.map((l, idx) => {
                  const count = completionMap[l.id] || 0;
                  const pct = Math.min(100, Math.round((count / denom) * 100));
                  return (
                    <div key={l.id}>
                      <div className="flex justify-between text-[13px]">
                        <span className="font-medium text-[#18181B]">
                          {idx + 1}. {l.title}
                        </span>
                        <span className="tabular-nums text-[#6E6D6A]">
                          {count} completed ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EFECE6]">
                        <div
                          className="h-full rounded-full bg-[#18181B]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#EAE8E3] bg-white p-6 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <HardDrive className="h-4 w-4" />
              Cloudflare R2 Storage Monitor
            </h2>
            <p className="mt-1 text-[12px] text-[#6E6D6A]">
              Bucket: <code>courseforge-videos</code> · Zero Egress Tier
            </p>
            <div className="mt-5 rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
              <div className="flex justify-between text-[12.5px] font-medium">
                <span>Used Storage</span>
                <span>0.0 GB / 10 GB Free</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E5E3DC]">
                <div className="h-full w-[2%] rounded-full bg-[#18181B]" />
              </div>
              <p className="mt-3 text-[11.5px] text-[#6E6D6A]">
                R2 Bandwidth: Unlimited free egress for all student video streams.
              </p>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}

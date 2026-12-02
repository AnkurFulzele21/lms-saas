"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ExternalLink, Loader2, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import { getCurrentUser } from "@/lib/lms-db";
import { fetchStudentLearningState, fetchStudentProfile } from "@/lib/student-db";

export default function StudentCertificatesPage() {
  const [studentName, setStudentName] = useState("Student");
  const [completedCourses, setCompletedCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!user) return;
        const [profile, state] = await Promise.all([
          fetchStudentProfile(user.id),
          fetchStudentLearningState(user.id),
        ]);
        setStudentName(profile?.full_name || user.email || "Student");
        setCompletedCourses(state.enrolledCourses.filter((c) => c.progress === 100));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <AppShell role="student" breadcrumb="Certificates & Achievements">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
          Certificates &amp; Achievements
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
          Complete 100% of a course to unlock your verifiable PDF certificate and LinkedIn credential.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking earned certificates...
        </div>
      ) : completedCourses.length === 0 ? (
        <section className="mt-6 rounded-3xl border border-[#EAE8E3] bg-white p-12 text-center">
          <Award className="mx-auto h-8 w-8 text-[#8C8B87]" />
          <p className="mt-3 text-[15px] font-semibold text-[#18181B]">No certificates earned yet</p>
          <p className="mt-1 text-[13px] text-[#6E6D6A]">
            Finish all lessons in any enrolled course and your verified certificate will appear here automatically.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex rounded-xl bg-[#18181B] px-5 py-2.5 text-[13px] font-medium text-white"
          >
            Back to My Learning
          </Link>
        </section>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {completedCourses.map((course) => {
            const certId = `CF-${course.id.slice(0, 8).toUpperCase()}`;
            const verifyUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/verify/${certId}`;
            const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
              course.title
            )}&organizationName=${encodeURIComponent("CourseForge Academy")}&certId=${certId}&certUrl=${encodeURIComponent(
              verifyUrl
            )}`;

            return (
              <div
                key={course.id}
                className="rounded-3xl border border-[#EAE8E3] bg-white p-6"
              >
                <div className="rounded-2xl border-4 border-double border-[#18181B] bg-[#F7F6F3] p-6 text-center">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#6E6D6A]">
                    CourseForge Academy
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-[#18181B]">
                    Certificate of Completion
                  </h2>
                  <p className="mt-2 text-[12px] text-[#6E6D6A]">Awarded to</p>
                  <p className="mt-0.5 text-lg font-semibold text-[#18181B]">{studentName}</p>
                  <p className="mt-2 text-[13px] font-medium text-[#3F3F46]">{course.title}</p>
                  <p className="mt-4 font-mono text-[10.5px] text-[#8C8B87]">ID: {certId}</p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-2 text-[12px] font-medium text-white"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(verifyUrl);
                      toast.success("Verification link copied!");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-white px-3.5 py-2 text-[12px] font-medium text-[#18181B]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Copy Verify Link
                  </button>
                  <a
                    href={linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2 text-[12px] font-medium text-[#18181B]"
                  >
                    Add to LinkedIn
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}

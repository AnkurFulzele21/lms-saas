"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CreditCard,
  DollarSign,
  HardDrive,
  Loader2,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell, KpiCard } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import {
  type DbAcademy,
  fetchInstructorCourses,
  getCurrentUser,
  getOrCreateDefaultAcademy,
} from "@/lib/lms-db";
import {
  type AuditLogRecord,
  type EnrollmentRecord,
  fetchAllEnrollments,
  fetchAuditLogs,
  fetchLessonQuestions,
  fetchStudentsDirectory,
  type StudentProfile,
} from "@/lib/admin-db";

export default function AdminDashboardOverviewPage() {
  const [academy, setAcademy] = useState<DbAcademy | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [unansweredCount, setUnansweredCount] = useState(0);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      const user = await getCurrentUser();
      if (!user) {
        setDbError("Please sign in at /login.");
        return;
      }
      const acad = await getOrCreateDefaultAcademy(
        user.id,
        user.email || "",
        (user.user_metadata?.full_name as string) || undefined
      );
      setAcademy(acad);

      const [cList, sList, eList] = await Promise.all([
        fetchInstructorCourses(acad.id),
        fetchStudentsDirectory().catch(() => [] as StudentProfile[]),
        fetchAllEnrollments().catch(() => [] as EnrollmentRecord[]),
      ]);
      setCourses(cList);
      setStudents(sList);
      setEnrollments(eList);

      const [qList, logs] = await Promise.all([
        fetchLessonQuestions(acad.id).catch(() => []),
        fetchAuditLogs(acad.id).catch(() => []),
      ]);
      setUnansweredCount(qList.filter((q) => !q.is_answered).length);
      setAuditLogs(logs.slice(0, 6));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load admin overview";
      setDbError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const paidEnrollments = enrollments.filter((e) => e.status === "paid" || !e.status);
  const failedPayments = enrollments.filter((e) => e.status === "failed").length;
  const totalRevenue = paidEnrollments.reduce((s, e) => s + (e.amount_paid_cents || 0), 0) / 100;
  const netSales =
    paidEnrollments.reduce(
      (s, e) => s + Math.max(0, (e.amount_paid_cents || 0) - (e.discount_cents || 0)),
      0
    ) / 100;

  // Compute last 14 days buckets from real enrollment & signup timestamps
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const rev =
      paidEnrollments
        .filter((e) => (e.enrolled_at || "").startsWith(key))
        .reduce((s, e) => s + (e.amount_paid_cents || 0), 0) / 100;
    const signups = students.filter((st) => (st.created_at || "").startsWith(key)).length;
    return { key, label, rev, signups };
  });

  const maxRev = Math.max(1, ...days.map((d) => d.rev));
  const maxSignups = Math.max(1, ...days.map((d) => d.signups));

  return (
    <AppShell role="instructor" breadcrumb="Dashboard Overview">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[12.5px] text-[#6E6D6A]">
            {academy ? `${academy.name} · Live Supabase Analytics` : "Loading academy..."}
          </p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-tight text-[#18181B]">
            Admin Command Center
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
            Revenue, enrollments, student activity, and system health in one view.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#3F3F46] hover:bg-[#F7F6F3]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#27272A]"
          >
            <Plus className="h-4 w-4" />
            Manage Courses
          </Link>
        </div>
      </div>

      {dbError && (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-900">
          <strong>Database Note:</strong> {dbError} — make sure you ran{" "}
          <code className="rounded bg-white px-1.5 py-0.5">0003_full_admin_lms_schema.sql</code> in
          Supabase SQL Editor.
        </div>
      )}

      {/* 5 Key Metrics Cards */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Total Revenue"
          value={`$${totalRevenue.toLocaleString()}`}
          delta="Gross paid orders"
          fillRatio={totalRevenue > 0 ? 0.75 : 0.08}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <KpiCard
          label="Net Sales"
          value={`$${netSales.toLocaleString()}`}
          delta="After discounts"
          fillRatio={netSales > 0 ? 0.65 : 0.08}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <KpiCard
          label="Total Students"
          value={String(students.length)}
          delta="Registered profiles"
          fillRatio={Math.min(1, students.length / 20)}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Enrollments"
          value={String(paidEnrollments.length)}
          delta={`Across ${courses.length} courses`}
          fillRatio={Math.min(1, paidEnrollments.length / 20)}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <KpiCard
          label="Published Courses"
          value={String(courses.filter((c) => c.status === "Published").length)}
          delta={`${courses.length} total in DB`}
          fillRatio={courses.length ? courses.filter((c) => c.status === "Published").length / courses.length : 0}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </section>

      {/* Actionable Alerts Row */}
      <section className="mt-5 grid gap-4 md:grid-cols-3">
        <Link
          href="/admin/engagement"
          className="flex items-center justify-between rounded-2xl border border-[#EAE8E3] bg-white p-4 transition hover:border-[#18181B]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#18181B]">
              <MessageSquareWarning className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-[#18181B]">Unanswered Q&amp;A</p>
              <p className="text-[11.5px] text-[#6E6D6A]">Lesson discussions needing reply</p>
            </div>
          </div>
          <span className="rounded-full bg-[#18181B] px-2.5 py-0.5 text-[12px] font-semibold text-white">
            {unansweredCount}
          </span>
        </Link>

        <Link
          href="/admin/payments"
          className="flex items-center justify-between rounded-2xl border border-[#EAE8E3] bg-white p-4 transition hover:border-[#18181B]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#18181B]">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-[#18181B]">Failed Payments</p>
              <p className="text-[11.5px] text-[#6E6D6A]">Orders requiring follow-up</p>
            </div>
          </div>
          <span className="rounded-full bg-[#EFECE6] px-2.5 py-0.5 text-[12px] font-semibold text-[#18181B]">
            {failedPayments}
          </span>
        </Link>

        <Link
          href="/admin/settings"
          className="flex flex-col justify-between rounded-2xl border border-[#EAE8E3] bg-white p-4 transition hover:border-[#18181B]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#18181B]">
              <HardDrive className="h-4 w-4" />
              Cloudflare R2 Storage
            </span>
            <span className="text-[11.5px] font-medium text-[#6E6D6A]">0.0 GB / 10 GB Free</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFECE6]">
            <div className="h-full w-[4%] rounded-full bg-[#18181B]" />
          </div>
        </Link>
      </section>

      {/* Visual Charts Row: Revenue Trend + Daily Signups */}
      <section className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
                <TrendingUp className="h-4 w-4" />
                Revenue Trend (Last 14 Days)
              </h2>
              <p className="text-[12px] text-[#6E6D6A]">Computed live from paid enrollments.</p>
            </div>
          </div>

          <div className="mt-6 flex h-40 items-end gap-2">
            {days.map((d) => (
              <div key={d.key} className="group flex flex-1 flex-col items-center gap-1.5">
                <div
                  title={`${d.label}: $${d.rev}`}
                  style={{ height: `${Math.max(6, Math.round((d.rev / maxRev) * 120))}px` }}
                  className={`w-full max-w-[24px] rounded-t-md ${
                    d.rev > 0 ? "bg-[#18181B]" : "bg-[#EAE7E0]"
                  }`}
                />
                <span className="text-[9.5px] text-[#8C8B87]">{d.label.split(" ")[1]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
                <Users className="h-4 w-4" />
                Daily Student Signups (Last 14 Days)
              </h2>
              <p className="text-[12px] text-[#6E6D6A]">Computed live from Supabase profiles.</p>
            </div>
          </div>

          <div className="mt-6 flex h-40 items-end gap-2">
            {days.map((d) => (
              <div key={d.key} className="group flex flex-1 flex-col items-center gap-1.5">
                <div
                  title={`${d.label}: ${d.signups} signups`}
                  style={{ height: `${Math.max(6, Math.round((d.signups / maxSignups) * 120))}px` }}
                  className={`w-full max-w-[24px] rounded-t-md ${
                    d.signups > 0 ? "bg-[#18181B]" : "bg-[#EAE7E0]"
                  }`}
                />
                <span className="text-[9.5px] text-[#8C8B87]">{d.label.split(" ")[1]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Activity Feed */}
      <section className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#18181B]">Recent Enrollments &amp; Signups</h2>
            <Link href="/admin/students" className="text-[12px] font-medium text-[#6E6D6A] hover:text-[#18181B]">
              View all students →
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-[#6E6D6A]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading activity...
            </div>
          ) : enrollments.length === 0 && students.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[#8C8B87]">No activity recorded yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EAE8E3]">
              {enrollments.slice(0, 5).map((e) => (
                <li key={e.id} className="flex items-center justify-between py-3 text-[13px]">
                  <div>
                    <span className="font-medium text-[#18181B]">
                      {e.profiles?.full_name || e.profiles?.email || "Student"}
                    </span>{" "}
                    enrolled in{" "}
                    <span className="font-medium text-[#18181B]">{e.courses?.title || "Course"}</span>
                  </div>
                  <span className="text-[12px] font-medium tabular-nums text-[#6E6D6A]">
                    ${(e.amount_paid_cents / 100).toFixed(0)} · {e.status}
                  </span>
                </li>
              ))}
              {students.slice(0, 3).map((st) => (
                <li key={st.id} className="flex items-center justify-between py-3 text-[13px]">
                  <div>
                    <span className="font-medium text-[#18181B]">{st.full_name || st.email}</span>{" "}
                    joined as <span className="rounded bg-[#F5F4F0] px-1.5 py-0.5 text-[11px]">{st.role}</span>
                  </div>
                  <span className="text-[11.5px] text-[#8C8B87]">
                    {new Date(st.created_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#18181B]">Admin Audit Trail</h2>
            <Link href="/admin/settings" className="text-[12px] font-medium text-[#6E6D6A] hover:text-[#18181B]">
              Full log →
            </Link>
          </div>
          {auditLogs.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[#8C8B87]">
              Actions like manual enrollments, course edits, and setting changes appear here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {auditLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-3 text-[12.5px]"
                >
                  <p className="font-medium text-[#18181B]">{log.action}</p>
                  <p className="mt-0.5 text-[11.5px] text-[#6E6D6A]">
                    {log.actor_email} · {log.details || ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </AppShell>
  );
}

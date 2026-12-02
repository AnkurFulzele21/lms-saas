"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  Download,
  Loader2,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import type { CourseItem } from "@/lib/lms-data";
import {
  type DbAcademy,
  fetchInstructorCourses,
  getCurrentUser,
  getOrCreateDefaultAcademy,
} from "@/lib/lms-db";
import {
  type EnrollmentRecord,
  fetchAllEnrollments,
  fetchStudentsDirectory,
  logAdminAction,
  manualEnrollStudent,
  revokeEnrollment,
  type StudentProfile,
  toggleStudentBan,
} from "@/lib/admin-db";

export default function AdminStudentsPage() {
  const [academy, setAcademy] = useState<DbAcademy | null>(null);
  const [actorEmail, setActorEmail] = useState("");
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "banned">("all");
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  const [enrollCourseId, setEnrollCourseId] = useState("");
  const [enrollDays, setEnrollDays] = useState("");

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
      const [sList, cList, eList] = await Promise.all([
        fetchStudentsDirectory(),
        fetchInstructorCourses(acad.id),
        fetchAllEnrollments(),
      ]);
      setStudents(sList);
      setCourses(cList);
      setEnrollments(eList);
      if (cList[0]) setEnrollCourseId(cList[0].id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load students");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function exportCsv() {
    const header = "id,full_name,email,role,is_banned,created_at\n";
    const rows = students
      .map(
        (s) =>
          `"${s.id}","${(s.full_name || "").replace(/"/g, '""')}","${s.email}","${s.role}","${s.is_banned}","${s.created_at}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleManualEnroll() {
    if (!selectedStudent || !enrollCourseId) return;
    try {
      await manualEnrollStudent(
        selectedStudent.id,
        enrollCourseId,
        enrollDays ? Number(enrollDays) : undefined
      );
      if (academy) {
        await logAdminAction(
          academy.id,
          actorEmail,
          "Manual Enrollment",
          `Granted ${selectedStudent.email} access to course ${enrollCourseId}`
        ).catch(() => {});
      }
      toast.success(`Enrolled ${selectedStudent.email}!`);
      setEnrollDays("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enrollment failed");
    }
  }

  async function handleRevoke(enrollmentId: string) {
    if (!window.confirm("Revoke student access to this course?")) return;
    try {
      await revokeEnrollment(enrollmentId);
      if (academy) {
        await logAdminAction(academy.id, actorEmail, "Revoked Enrollment", enrollmentId).catch(() => {});
      }
      toast.success("Access revoked.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Revoke failed");
    }
  }

  async function handleBanToggle(student: StudentProfile) {
    const nextBanned = !student.is_banned;
    try {
      await toggleStudentBan(student.id, nextBanned);
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? { ...s, is_banned: nextBanned } : s))
      );
      if (selectedStudent?.id === student.id) {
        setSelectedStudent({ ...selectedStudent, is_banned: nextBanned });
      }
      if (academy) {
        await logAdminAction(
          academy.id,
          actorEmail,
          nextBanned ? "Banned User" : "Unbanned User",
          student.email
        ).catch(() => {});
      }
      toast.success(nextBanned ? "Account suspended." : "Account restored.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Moderation update failed");
    }
  }

  const filtered = students.filter((s) => {
    const matchFilter =
      filter === "all" || (filter === "banned" ? s.is_banned : !s.is_banned);
    const matchQuery =
      !query.trim() ||
      s.email.toLowerCase().includes(query.toLowerCase()) ||
      (s.full_name || "").toLowerCase().includes(query.toLowerCase()) ||
      (s.phone || "").includes(query);
    return matchFilter && matchQuery;
  });

  const selectedEnrollments = selectedStudent
    ? enrollments.filter((e) => e.user_id === selectedStudent.id)
    : [];

  return (
    <AppShell role="instructor" breadcrumb="Student & Enrollment Management">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
            Students &amp; Enrollments
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
            Search students, grant manual course access, revoke validity, or export to CSV.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 rounded-xl border border-[#EAE8E3] bg-white px-4 py-2 text-[13px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <section className="mt-6 rounded-2xl border border-[#EAE8E3] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, phone..."
              className="h-9 w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] pl-9 pr-3 text-[13px] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5">
            {(["all", "active", "banned"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium capitalize ${
                  filter === tab
                    ? "bg-[#18181B] text-white"
                    : "border border-[#EAE8E3] bg-[#F7F6F3] text-[#6E6D6A]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-[#6E6D6A]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading students...
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#8C8B87]">No students found.</p>
        ) : (
          <div className="divide-y divide-[#EAE8E3]">
            {filtered.map((student) => {
              const userEnrolls = enrollments.filter((e) => e.user_id === student.id);
              const totalSpent =
                userEnrolls.reduce((s, e) => s + (e.amount_paid_cents || 0), 0) / 100;
              return (
                <div
                  key={student.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-[14px] font-semibold text-[#18181B]">
                        {student.full_name || "Unnamed User"}
                      </p>
                      <span className="rounded-full bg-[#F5F4F0] px-2 py-0.5 text-[10.5px] font-medium text-[#52524E]">
                        {student.role}
                      </span>
                      {student.is_banned && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10.5px] font-medium text-red-700">
                          Banned
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#6E6D6A]">
                      {student.email} · {userEnrolls.length} courses · Spent ${totalSpent} · Joined{" "}
                      {new Date(student.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(student)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Manage Access
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBanToggle(student)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#EAE8E3] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
                    >
                      {student.is_banned ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Restore
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" />
                          Suspend
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Individual Student Profile & Manual Override Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-3xl border border-[#EAE8E3] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#18181B]">
                  {selectedStudent.full_name || selectedStudent.email}
                </h2>
                <p className="text-[12px] text-[#6E6D6A]">{selectedStudent.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-lg p-1.5 text-[#6E6D6A] hover:bg-[#F5F4F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Manual Enroll Override */}
            <div className="mt-5 rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
              <p className="text-[13px] font-semibold text-[#18181B]">
                Manual Enroll (Admin Override)
              </p>
              <p className="text-[11.5px] text-[#6E6D6A]">
                Grant free access for offline UPI transfers, scholarships, or team members.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <select
                  value={enrollCourseId}
                  onChange={(e) => setEnrollCourseId(e.target.value)}
                  className="h-9 rounded-xl border border-[#E5E3DC] bg-white px-2.5 text-[12.5px] sm:col-span-2"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  value={enrollDays}
                  onChange={(e) => setEnrollDays(e.target.value)}
                  placeholder="Days (blank=lifetime)"
                  className="h-9 rounded-xl border border-[#E5E3DC] bg-white px-2.5 text-[12px]"
                />
              </div>
              <button
                type="button"
                onClick={handleManualEnroll}
                className="mt-3 w-full rounded-xl bg-[#18181B] py-2 text-[12.5px] font-medium text-white hover:bg-[#27272A]"
              >
                Grant Course Access
              </button>
            </div>

            {/* Active Enrollments */}
            <div className="mt-5">
              <p className="text-[13px] font-semibold text-[#18181B]">
                Enrolled Courses ({selectedEnrollments.length})
              </p>
              {selectedEnrollments.length === 0 ? (
                <p className="mt-2 text-[12.5px] text-[#8C8B87]">Not enrolled in any course yet.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {selectedEnrollments.map((en) => (
                    <li
                      key={en.id}
                      className="flex items-center justify-between rounded-xl border border-[#EAE8E3] px-3 py-2 text-[12.5px]"
                    >
                      <div>
                        <p className="font-medium text-[#18181B]">{en.courses?.title || en.course_id}</p>
                        <p className="text-[11px] text-[#6E6D6A]">
                          Gateway: {en.gateway} ·{" "}
                          {en.expires_at
                            ? `Expires ${new Date(en.expires_at).toLocaleDateString()}`
                            : "Lifetime"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevoke(en.id)}
                        className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                      >
                        Revoke
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

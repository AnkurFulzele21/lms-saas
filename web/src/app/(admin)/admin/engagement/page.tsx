"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, CheckCircle2, Loader2, MessageSquare, Pin, Plus, Save, Star, Trash2 } from "lucide-react";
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
  type CertificateSettingsRecord,
  type CourseReviewRecord,
  createQuiz,
  deleteLessonQuestion,
  deleteQuiz,
  fetchCertificateSettings,
  fetchLessonQuestions,
  fetchQuizzes,
  fetchReviews,
  type LessonQuestionRecord,
  type QuizRecord,
  replyLessonQuestion,
  saveCertificateSettings,
  togglePinQuestion,
  updateReviewStatus,
} from "@/lib/admin-db";

export default function AdminEngagementPage() {
  const [tab, setTab] = useState<"quizzes" | "certificates" | "qa" | "reviews">("quizzes");
  const [academy, setAcademy] = useState<DbAcademy | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [cert, setCert] = useState<CertificateSettingsRecord | null>(null);
  const [questions, setQuestions] = useState<LessonQuestionRecord[]>([]);
  const [reviews, setReviews] = useState<CourseReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Quiz form
  const [quizTitle, setQuizTitle] = useState("");
  const [quizCourseId, setQuizCourseId] = useState("");
  const [passingPct, setPassingPct] = useState("75");
  const [timeLimit, setTimeLimit] = useState("15");
  const [maxAttempts, setMaxAttempts] = useState("3");
  const [sampleQ, setSampleQ] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getCurrentUser();
      if (!user) return;
      const acad = await getOrCreateDefaultAcademy(
        user.id,
        user.email || "",
        (user.user_metadata?.full_name as string) || undefined
      );
      setAcademy(acad);
      const [cList, qz, cs, lq, rv] = await Promise.all([
        fetchInstructorCourses(acad.id).catch(() => []),
        fetchQuizzes(acad.id).catch(() => []),
        fetchCertificateSettings(acad.id),
        fetchLessonQuestions(acad.id).catch(() => []),
        fetchReviews(acad.id).catch(() => []),
      ]);
      setCourses(cList);
      setQuizzes(qz);
      setCert(cs);
      setQuestions(lq);
      setReviews(rv);
      if (cList[0]) setQuizCourseId(cList[0].id);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!academy || !quizTitle.trim()) return;
    try {
      await createQuiz({
        academy_id: academy.id,
        course_id: quizCourseId || null,
        title: quizTitle.trim(),
        passing_pct: Number(passingPct) || 75,
        time_limit_mins: Number(timeLimit) || 15,
        max_attempts: Number(maxAttempts) || 3,
        shuffle_questions: true,
        show_answers: true,
        questions: sampleQ.trim()
          ? [
              {
                prompt: sampleQ.trim(),
                type: "true_false",
                options: ["True", "False"],
                correctIndex: 0,
              },
            ]
          : [],
      });
      setQuizTitle("");
      setSampleQ("");
      toast.success("Quiz saved to Supabase!");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save quiz");
    }
  }

  async function handleSaveCertificate(e: React.FormEvent) {
    e.preventDefault();
    if (!cert) return;
    try {
      await saveCertificateSettings(cert);
      toast.success("Certificate designer settings saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save certificate settings");
    }
  }

  return (
    <AppShell role="instructor" breadcrumb="Assessments, Certificates & Engagement">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
          Assessments, Certificates &amp; Community
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
          Build quizzes, customize completion certificates, reply to student Q&amp;A, and moderate reviews.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            { id: "quizzes", label: `Quizzes (${quizzes.length})` },
            { id: "certificates", label: "Certificate Designer" },
            { id: "qa", label: `Lesson Q&A (${questions.filter((q) => !q.is_answered).length} unanswered)` },
            { id: "reviews", label: `Reviews (${reviews.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-[13px] font-medium transition ${
              tab === t.id
                ? "bg-[#18181B] text-white"
                : "border border-[#EAE8E3] bg-white text-[#6E6D6A] hover:text-[#18181B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading engagement tools...
        </div>
      ) : tab === "quizzes" ? (
        <section className="mt-5 grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleCreateQuiz}
            className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-5"
          >
            <h2 className="text-[15px] font-semibold text-[#18181B]">Create Quiz</h2>
            <input
              type="text"
              required
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder="Quiz title (e.g., Supabase RLS Mastery)"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
            {courses.length > 0 && (
              <select
                value={quizCourseId}
                onChange={(e) => setQuizCourseId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-[#6E6D6A]">Pass %</label>
                <input
                  type="number"
                  value={passingPct}
                  onChange={(e) => setPassingPct(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[13px]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#6E6D6A]">Time (min)</label>
                <input
                  type="number"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[13px]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#6E6D6A]">Max Tries</label>
                <input
                  type="number"
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[13px]"
                />
              </div>
            </div>
            <input
              type="text"
              value={sampleQ}
              onChange={(e) => setSampleQ(e.target.value)}
              placeholder="First question prompt (optional)"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              Create Quiz
            </button>
          </form>

          <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-7">
            <h2 className="text-[15px] font-semibold text-[#18181B]">Saved Quizzes</h2>
            {quizzes.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-[#8C8B87]">No quizzes yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EAE8E3]">
                {quizzes.map((q) => (
                  <li key={q.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-[14px] font-semibold text-[#18181B]">{q.title}</p>
                      <p className="text-[12px] text-[#6E6D6A]">
                        Pass: {q.passing_pct}% · {q.time_limit_mins} min · Max {q.max_attempts} attempts ·{" "}
                        {q.questions.length} questions
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteQuiz(q.id);
                        toast.success("Quiz deleted.");
                        load();
                      }}
                      className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : tab === "certificates" && cert ? (
        <section className="mt-5 grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveCertificate}
            className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-6"
          >
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <Award className="h-4 w-4" />
              Certificate Configuration
            </h2>
            <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5 text-[13px]">
              <span>Auto-issue on 100% course completion</span>
              <input
                type="checkbox"
                checked={cert.auto_issue}
                onChange={(e) => setCert({ ...cert, auto_issue: e.target.checked })}
                className="h-4 w-4 accent-[#18181B]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5 text-[13px]">
              <span>Include Unique Verification ID &amp; QR Code</span>
              <input
                type="checkbox"
                checked={cert.enable_qr_verification}
                onChange={(e) => setCert({ ...cert, enable_qr_verification: e.target.checked })}
                className="h-4 w-4 accent-[#18181B]"
              />
            </label>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Organization Name</label>
              <input
                type="text"
                value={cert.org_name}
                onChange={(e) => setCert({ ...cert, org_name: e.target.value })}
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Logo Image URL</label>
              <input
                type="text"
                value={cert.logo_url || ""}
                onChange={(e) => setCert({ ...cert, logo_url: e.target.value })}
                placeholder="https://..."
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Founder Signature URL</label>
              <input
                type="text"
                value={cert.signature_url || ""}
                onChange={(e) => setCert({ ...cert, signature_url: e.target.value })}
                placeholder="https://..."
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
            </div>
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[13px] font-medium text-white"
            >
              <Save className="h-4 w-4" />
              Save Certificate Settings
            </button>
          </form>

          {/* Live Certificate Preview */}
          <div className="flex items-center justify-center rounded-2xl border border-[#EAE8E3] bg-white p-6 lg:col-span-6">
            <div className="w-full rounded-2xl border-4 border-double border-[#18181B] bg-[#F7F6F3] p-8 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6E6D6A]">
                {cert.org_name}
              </p>
              <h3 className="mt-3 text-2xl font-semibold text-[#18181B]">
                Certificate of Completion
              </h3>
              <p className="mt-3 text-[13px] text-[#6E6D6A]">Awarded to</p>
              <p className="mt-1 text-xl font-semibold text-[#18181B]">Student Name</p>
              <p className="mt-3 text-[12px] text-[#6E6D6A]">
                For successfully completing all modules and assessments.
              </p>
              {cert.enable_qr_verification && (
                <p className="mt-5 font-mono text-[10.5px] text-[#8C8B87]">
                  Verify ID: CF-CERT-2026-VERIFIED
                </p>
              )}
            </div>
          </div>
        </section>
      ) : tab === "qa" ? (
        <section className="mt-5 rounded-2xl border border-[#EAE8E3] bg-white p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
            <MessageSquare className="h-4 w-4" />
            Lesson Q&amp;A Inbox
          </h2>
          {questions.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#8C8B87]">
              No student questions yet. Questions submitted inside lessons appear here.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {questions.map((q) => (
                <div key={q.id} className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-[#18181B]">
                      {q.student_email} {q.is_pinned && "· Pinned"}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await togglePinQuestion(q.id, !q.is_pinned);
                          load();
                        }}
                        className="rounded-lg border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A]"
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteLessonQuestion(q.id);
                          load();
                        }}
                        className="rounded-lg border border-[#EAE8E3] bg-white p-1.5 text-[#6E6D6A] hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[13.5px] text-[#18181B]">{q.question_text}</p>
                  {q.reply_text ? (
                    <p className="mt-2 rounded-xl bg-white p-2.5 text-[12.5px] text-[#3F3F46]">
                      <strong>Instructor Reply:</strong> {q.reply_text}
                    </p>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={replyDrafts[q.id] || ""}
                        onChange={(e) => setReplyDrafts({ ...replyDrafts, [q.id]: e.target.value })}
                        placeholder="Write instructor reply..."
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
        </section>
      ) : (
        <section className="mt-5 rounded-2xl border border-[#EAE8E3] bg-white p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
            <Star className="h-4 w-4" />
            Course Reviews Moderation
          </h2>
          {reviews.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#8C8B87]">
              No student reviews submitted yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#EAE8E3]">
              {reviews.map((r) => (
                <div key={r.id} className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#18181B]">
                      {r.student_name} · {"★".repeat(r.rating)}
                    </p>
                    <p className="mt-0.5 text-[13px] text-[#6E6D6A]">{r.review_text}</p>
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
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-medium capitalize ${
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
        </section>
      )}
    </AppShell>
  );
}

"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Loader2,
  Lock,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import type { CourseItem } from "@/lib/lms-data";
import {
  fetchCompletedLessonIds,
  fetchCourseById,
  getCurrentUser,
  upsertLessonCompletion,
} from "@/lib/lms-db";
import {
  type CourseQuiz,
  fetchLessonQuestionsPublic,
  fetchQuizzesForCourse,
  postLessonQuestion,
  type StudentLessonQuestion,
} from "@/lib/student-db";

export default function CourseLearnPlayerPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = use(params);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [activeLessonId, setActiveLessonId] = useState("");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [playbackRate, setPlaybackRate] = useState(1);
  const [autoPlayNext, setAutoPlayNext] = useState(true);

  const [activeTab, setActiveTab] = useState<"overview" | "resources" | "qa" | "notes" | "quiz">(
    "overview"
  );
  const [questions, setQuestions] = useState<StudentLessonQuestion[]>([]);
  const [newQuestion, setNewQuestion] = useState("");
  const [scratchpad, setScratchpad] = useState("");
  const [quizzes, setQuizzes] = useState<CourseQuiz[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [watermarkPos, setWatermarkPos] = useState({ top: 14, left: 14 });

  // Offline network detection banner + moving anti-piracy watermark
  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    const timer = window.setInterval(() => {
      setWatermarkPos({
        top: 12 + Math.floor(Math.random() * 68),
        left: 10 + Math.floor(Math.random() * 55),
      });
    }, 12000);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const [dbCourse, user] = await Promise.all([fetchCourseById(courseSlug), getCurrentUser()]);
        setCourse(dbCourse);
        if (user) {
          setUserId(user.id);
          setUserEmail(user.email || "");
          setCompletedIds(await fetchCompletedLessonIds(user.id));
        }
        if (dbCourse) {
          const first = dbCourse.modules.flatMap((m) => m.lessons)[0];
          if (first) setActiveLessonId(first.id);
          setQuizzes(await fetchQuizzesForCourse(dbCourse.id));
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [courseSlug]);

  // Load lesson Q&A & personal scratchpad whenever active lesson changes
  useEffect(() => {
    if (!activeLessonId) return;
    fetchLessonQuestionsPublic(activeLessonId).then(setQuestions);
    try {
      setScratchpad(localStorage.getItem(`cf_note_${activeLessonId}`) || "");
    } catch {
      setScratchpad("");
    }
  }, [activeLessonId]);

  // Sync playback rate
  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = playbackRate;
  }, [playbackRate, activeLessonId]);

  // Keyboard shortcuts (Space = play/pause, Left/Right = skip 10s)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        !videoRef.current
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (videoRef.current.paused) videoRef.current.play();
        else videoRef.current.pause();
      } else if (e.code === "ArrowRight") {
        videoRef.current.currentTime += 10;
      } else if (e.code === "ArrowLeft") {
        videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const allLessons = course ? course.modules.flatMap((m) => m.lessons) : [];
  const activeIdx = allLessons.findIndex((l) => l.id === activeLessonId);
  const activeLesson = allLessons[activeIdx] || allLessons[0];
  const isCompleted = activeLesson ? completedIds.includes(activeLesson.id) : false;
  const progressPct = Math.round((completedIds.length / Math.max(1, allLessons.length)) * 100);

  const goToLesson = useCallback(
    (idx: number) => {
      if (idx >= 0 && idx < allLessons.length) {
        setActiveLessonId(allLessons[idx].id);
      }
    },
    [allLessons]
  );

  async function handleToggleComplete(advanceNext = false) {
    if (!activeLesson) return;
    if (!userId) {
      toast.error("Sign in to save progress.");
      return;
    }
    const nextDone = advanceNext ? true : !isCompleted;
    setCompletedIds((prev) =>
      nextDone ? [...new Set([...prev, activeLesson.id])] : prev.filter((id) => id !== activeLesson.id)
    );
    try {
      await upsertLessonCompletion(userId, activeLesson.id, nextDone);
      toast.success(nextDone ? "Lesson marked complete!" : "Marked incomplete.");
      if (advanceNext && activeIdx < allLessons.length - 1) {
        goToLesson(activeIdx + 1);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update progress");
    }
  }

  async function handleAskQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!course || !activeLesson || !newQuestion.trim() || !userEmail) return;
    try {
      await postLessonQuestion({
        courseId: course.id,
        lessonId: activeLesson.id,
        studentEmail: userEmail,
        questionText: newQuestion,
      });
      setNewQuestion("");
      setQuestions(await fetchLessonQuestionsPublic(activeLesson.id));
      toast.success("Question posted to instructor Q&A!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not post question");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-[#F5F4F0] text-[14px] text-[#6E6D6A]">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading Course Player...
      </div>
    );
  }

  if (!course || !activeLesson) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] p-6 text-center">
        <p className="text-lg font-semibold text-[#18181B]">Course not found</p>
        <Link
          href="/dashboard"
          className="mt-4 rounded-xl bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white"
        >
          Back to My Learning
        </Link>
      </div>
    );
  }

  const activeQuiz = quizzes[0] || null;
  const quizScorePct =
    activeQuiz && activeQuiz.questions.length > 0
      ? Math.round(
          (activeQuiz.questions.filter((q, idx) => quizAnswers[idx] === q.correctIndex).length /
            activeQuiz.questions.length) *
            100
        )
      : 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F0] text-[#18181B]">
      {/* Top Distraction-Free Player Navbar */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE8E3] bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3 py-1.5 text-[12.5px] font-medium text-[#18181B] hover:bg-[#EFECE6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            My Learning
          </Link>
          <h1 className="truncate text-[15px] font-semibold text-[#18181B]">{course.title}</h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden w-44 sm:block">
            <div className="flex justify-between text-[11px] font-medium text-[#6E6D6A]">
              <span>
                {completedIds.length}/{allLessons.length} Lessons
              </span>
              <span className="text-[#18181B]">{progressPct}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EFECE6]">
              <div
                className="h-full rounded-full bg-[#18181B] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {progressPct === 100 && (
            <Link
              href="/dashboard/certificates"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-1.5 text-[12px] font-medium text-white"
            >
              <Award className="h-3.5 w-3.5" />
              Get Certificate
            </Link>
          )}

          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            className="rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-2 text-[#18181B]"
            title="Toggle curriculum sidebar"
          >
            {sidebarOpen ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Offline Connection Warning Banner */}
      {isOffline && (
        <div className="bg-red-700 px-4 py-2 text-center text-[12.5px] font-medium text-white">
          No Internet Connection — progress updates will pause until you reconnect.
        </div>
      )}

      {/* Main Stage + Collapsible Curriculum Sidebar */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 p-4 lg:flex-row lg:p-6">
        <div className="min-w-0 flex-1 space-y-5">
          {/* Main Video OR Inline Quiz Lesson Stage */}
          {activeLesson.lessonType === "quiz" && activeLesson.quizData ? (
            <div className="rounded-2xl border border-[#EAE8E3] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE8E3] pb-4">
                <div>
                  <span className="rounded-full bg-[#F5F4F0] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B]">
                    Module Quiz · Pass {activeLesson.quizData.passingPct}%
                  </span>
                  <h2 className="mt-2 text-xl font-semibold text-[#18181B]">{activeLesson.title}</h2>
                </div>
                {quizSubmitted && (
                  <span
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                      Math.round(
                        (activeLesson.quizData.questions.filter(
                          (q, i) => quizAnswers[i] === q.correctIndex
                        ).length /
                          Math.max(1, activeLesson.quizData.questions.length)) *
                          100
                      ) >= activeLesson.quizData.passingPct
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    Score:{" "}
                    {Math.round(
                      (activeLesson.quizData.questions.filter(
                        (q, i) => quizAnswers[i] === q.correctIndex
                      ).length /
                        Math.max(1, activeLesson.quizData.questions.length)) *
                        100
                    )}
                    %
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-4">
                {activeLesson.quizData.questions.map((q, qIdx) => (
                  <div key={qIdx} className="rounded-xl border border-[#EAE8E3] p-4">
                    <p className="text-[14px] font-medium text-[#18181B]">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                      {q.options.map((opt, oIdx) => (
                        <label
                          key={oIdx}
                          className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#F7F6F3] px-3 py-2 text-[13px]"
                        >
                          <input
                            type="radio"
                            name={`inline-q-${qIdx}`}
                            checked={quizAnswers[qIdx] === oIdx}
                            onChange={() => setQuizAnswers({ ...quizAnswers, [qIdx]: oIdx })}
                            className="accent-[#18181B]"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex gap-2">
                {!quizSubmitted ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizSubmitted(true);
                      const pct = Math.round(
                        (activeLesson.quizData!.questions.filter(
                          (q, i) => quizAnswers[i] === q.correctIndex
                        ).length /
                          Math.max(1, activeLesson.quizData!.questions.length)) *
                          100
                      );
                      if (pct >= activeLesson.quizData!.passingPct) {
                        handleToggleComplete(false);
                      }
                    }}
                    className="rounded-xl bg-[#18181B] px-5 py-2.5 text-[13px] font-medium text-white"
                  >
                    Submit Quiz
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizSubmitted(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] px-4 py-2 text-[13px] font-medium"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake Quiz
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-[#EAE8E3] bg-[#141416] text-white shadow-sm">
              {/* Dynamic Moving Anti-Piracy Watermark */}
              {userEmail && (
                <div
                  style={{ top: `${watermarkPos.top}%`, left: `${watermarkPos.left}%` }}
                  className="pointer-events-none absolute z-10 select-none rounded bg-black/25 px-2 py-0.5 font-mono text-[11px] text-white/35 transition-all duration-1000"
                >
                  {userEmail} · {userId?.slice(0, 6)}
                </div>
              )}
              {activeLesson.muxPlaybackId && activeLesson.muxPlaybackId.startsWith("http") ? (
                activeLesson.muxPlaybackId.includes("youtube.com/embed") ||
                activeLesson.muxPlaybackId.includes("player.vimeo.com") ? (
                  <iframe
                    src={activeLesson.muxPlaybackId}
                    title={activeLesson.title}
                    className="aspect-video w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    ref={videoRef}
                    key={activeLesson.id}
                    src={activeLesson.muxPlaybackId}
                    controls
                    onEnded={() => {
                      if (autoPlayNext) handleToggleComplete(true);
                    }}
                    className="aspect-video w-full bg-black"
                  />
                )
              ) : (
                <div className="flex aspect-video flex-col items-center justify-center bg-gradient-to-br from-[#1C1B19] to-[#0E0E10] p-6 text-center">
                  <Play className="h-10 w-10 text-white/80" />
                  <p className="mt-3 text-[16px] font-semibold">{activeLesson.title}</p>
                  <p className="mt-1 text-[12.5px] text-white/60">
                    Attach a Cloudflare R2 / MP4 / YouTube URL in Instructor Studio to stream video here.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Action Controls Bar Below Video */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE8E3] bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => goToLesson(activeIdx - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2 text-[12.5px] font-medium text-[#18181B] disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => handleToggleComplete(false)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium ${
                  isCompleted
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border border-[#EAE8E3] bg-white text-[#18181B]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isCompleted ? "Completed" : "Mark Complete"}
              </button>
              <button
                type="button"
                onClick={() => handleToggleComplete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-[12.5px] font-medium text-white hover:bg-[#27272A]"
              >
                Complete &amp; Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-3 text-[12px] text-[#6E6D6A]">
              <label className="flex items-center gap-1.5">
                Speed:
                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  className="rounded-lg border border-[#EAE8E3] bg-[#F7F6F3] px-2 py-1 text-[#18181B]"
                >
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <option key={r} value={r}>
                      {r}x
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={autoPlayNext}
                  onChange={(e) => setAutoPlayNext(e.target.checked)}
                  className="accent-[#18181B]"
                />
                Auto-next
              </label>
            </div>
          </div>

          {/* 5 Tabs Below Player */}
          <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
            <div className="flex flex-wrap gap-2 border-b border-[#EAE8E3] pb-3">
              {(
                [
                  { id: "overview", label: "Overview" },
                  { id: "resources", label: "Resources" },
                  { id: "qa", label: `Q&A (${questions.length})` },
                  { id: "notes", label: "Personal Scratchpad" },
                  { id: "quiz", label: `Quizzes (${quizzes.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                    activeTab === t.id
                      ? "bg-[#18181B] text-white"
                      : "text-[#6E6D6A] hover:bg-[#F5F4F0] hover:text-[#18181B]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "overview" && (
              <div className="mt-4">
                <h2 className="text-[16px] font-semibold text-[#18181B]">{activeLesson.title}</h2>
                <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#52524E]">
                  {activeLesson.summary || "No summary written for this lesson yet."}
                </p>
              </div>
            )}

            {activeTab === "resources" && (
              <div className="mt-4 text-[13px] text-[#6E6D6A]">
                No downloadable files attached to this lesson yet.
              </div>
            )}

            {activeTab === "qa" && (
              <div className="mt-4 space-y-4">
                <form onSubmit={handleAskQuestion} className="flex gap-2">
                  <input
                    type="text"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder="Ask a question about this lesson..."
                    className="h-10 flex-1 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13px] focus:border-[#18181B] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[12.5px] font-medium text-white"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Post
                  </button>
                </form>

                {questions.length === 0 ? (
                  <p className="text-[13px] text-[#8C8B87]">
                    No questions on this lesson yet. Be the first to ask!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {questions.map((q) => (
                      <div key={q.id} className="rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-3.5">
                        <p className="text-[12px] font-semibold text-[#18181B]">
                          {q.student_email} {q.is_pinned && "· Pinned"}
                        </p>
                        <p className="mt-1 text-[13px] text-[#18181B]">{q.question_text}</p>
                        {q.reply_text && (
                          <div className="mt-2 rounded-lg bg-white p-2.5 text-[12.5px] text-[#3F3F46]">
                            <span className="rounded bg-[#18181B] px-1.5 py-0.5 text-[10px] font-medium text-white">
                              Instructor
                            </span>{" "}
                            {q.reply_text}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "notes" && (
              <div className="mt-4">
                <textarea
                  value={scratchpad}
                  onChange={(e) => {
                    setScratchpad(e.target.value);
                    try {
                      localStorage.setItem(`cf_note_${activeLesson.id}`, e.target.value);
                    } catch {
                      // ignore storage quota errors
                    }
                  }}
                  placeholder="Write your private notes for this lesson (auto-saved locally)..."
                  className="min-h-[130px] w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-3.5 text-[13.5px] focus:border-[#18181B] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {activeTab === "quiz" && (
              <div className="mt-4">
                {!activeQuiz ? (
                  <p className="text-[13px] text-[#8C8B87]">
                    No quiz has been added to this course yet. Instructors can add quizzes in `/admin/engagement`.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F6F3] p-3.5">
                      <div>
                        <p className="text-[14px] font-semibold text-[#18181B]">{activeQuiz.title}</p>
                        <p className="text-[12px] text-[#6E6D6A]">
                          Passing score: {activeQuiz.passing_pct}% · Time limit: {activeQuiz.time_limit_mins} mins
                        </p>
                      </div>
                      {quizSubmitted && (
                        <span
                          className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                            quizScorePct >= activeQuiz.passing_pct
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {quizScorePct}% — {quizScorePct >= activeQuiz.passing_pct ? "Passed!" : "Try Again"}
                        </span>
                      )}
                    </div>

                    {activeQuiz.questions.map((q, qIdx) => (
                      <div key={qIdx} className="rounded-xl border border-[#EAE8E3] p-4">
                        <p className="text-[13.5px] font-medium text-[#18181B]">
                          {qIdx + 1}. {q.prompt}
                        </p>
                        <div className="mt-2.5 space-y-1.5">
                          {q.options.map((opt, oIdx) => (
                            <label
                              key={oIdx}
                              className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#F7F6F3] px-3 py-2 text-[13px]"
                            >
                              <input
                                type="radio"
                                name={`q-${qIdx}`}
                                checked={quizAnswers[qIdx] === oIdx}
                                onChange={() => setQuizAnswers({ ...quizAnswers, [qIdx]: oIdx })}
                                className="accent-[#18181B]"
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="flex gap-2">
                      {!quizSubmitted ? (
                        <button
                          type="button"
                          onClick={() => setQuizSubmitted(true)}
                          className="rounded-xl bg-[#18181B] px-5 py-2 text-[13px] font-medium text-white"
                        >
                          Submit Quiz
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setQuizAnswers({});
                            setQuizSubmitted(false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] px-4 py-2 text-[13px] font-medium"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Retake Quiz
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Searchable Curriculum Sidebar */}
        {sidebarOpen && (
          <aside className="w-full shrink-0 rounded-2xl border border-[#EAE8E3] bg-white p-4 lg:w-[340px]">
            <h2 className="text-[14.5px] font-semibold text-[#18181B]">Curriculum</h2>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8B87]" />
              <input
                type="search"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder="Search lessons..."
                className="h-9 w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] pl-8 pr-3 text-[12.5px] focus:border-[#18181B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-4 space-y-4">
              {course.modules.map((mod) => {
                const visibleLessons = mod.lessons.filter(
                  (l) =>
                    !sidebarSearch.trim() ||
                    l.title.toLowerCase().includes(sidebarSearch.toLowerCase())
                );
                if (visibleLessons.length === 0) return null;
                return (
                  <div key={mod.id}>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8C8B87]">
                      {mod.title}
                    </p>
                    <ul className="space-y-1">
                      {visibleLessons.map((lesson) => {
                        const isActive = lesson.id === activeLesson.id;
                        const done = completedIds.includes(lesson.id);
                        return (
                          <li key={lesson.id}>
                            <button
                              type="button"
                              onClick={() => setActiveLessonId(lesson.id)}
                              className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                                isActive
                                  ? "border-[#18181B] bg-[#F7F6F3]"
                                  : "border-transparent hover:bg-[#F7F6F3]"
                              }`}
                            >
                              {done ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                              ) : isActive ? (
                                <Play className="mt-0.5 h-4 w-4 shrink-0 fill-current text-[#18181B]" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A09A]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-[12.5px] font-medium leading-snug text-[#18181B]">
                                  {lesson.title}
                                </p>
                                <span className="text-[11px] text-[#6E6D6A]">{lesson.duration}</span>
                              </div>
                              {!lesson.isFreePreview && !userId && (
                                <Lock className="mt-0.5 h-3.5 w-3.5 text-[#8C8B87]" />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

import { createClient } from "@/lib/supabase/client";
import type { CourseItem } from "@/lib/lms-data";
import { fetchCompletedLessonIds, fetchPublishedCatalog } from "@/lib/lms-db";

export interface StudentEnrollment {
  id: string;
  course_id: string;
  amount_paid_cents: number;
  discount_cents: number;
  tax_cents: number;
  status: string;
  gateway: string;
  expires_at: string | null;
  enrolled_at: string;
}

export interface StudentLessonQuestion {
  id: string;
  student_email: string;
  question_text: string;
  reply_text: string | null;
  is_answered: boolean;
  is_pinned: boolean;
  created_at: string;
}

export interface CourseQuiz {
  id: string;
  title: string;
  passing_pct: number;
  time_limit_mins: number;
  max_attempts: number;
  show_answers: boolean;
  questions: {
    prompt: string;
    type: "mcq" | "true_false";
    options: string[];
    correctIndex: number;
  }[];
}

export async function fetchStudentProfile(userId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, role, created_at")
    .eq("id", userId)
    .maybeSingle();
  return data;
}

export async function updateStudentProfile(userId: string, fullName: string, phone: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName.trim(), phone: phone.trim() || null })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  await supabase.auth.updateUser({ data: { full_name: fullName.trim() } });
}

export async function fetchStudentEnrollments(userId: string): Promise<StudentEnrollment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("enrollments")
    .select("id, course_id, amount_paid_cents, discount_cents, tax_cents, status, gateway, expires_at, enrolled_at")
    .eq("user_id", userId)
    .order("enrolled_at", { ascending: false });
  if (error) return [];
  return (data ?? []) as StudentEnrollment[];
}

export async function fetchStudentLearningState(userId: string): Promise<{
  enrolledCourses: (CourseItem & { enrollment: StudentEnrollment })[];
  catalog: CourseItem[];
  completedIds: string[];
}> {
  const [completedIds, enrollments] = await Promise.all([
    fetchCompletedLessonIds(userId),
    fetchStudentEnrollments(userId),
  ]);
  const catalog = await fetchPublishedCatalog(completedIds);
  const enrollMap = new Map(enrollments.map((e) => [e.course_id, e]));

  const enrolledCourses = catalog
    .filter((c) => enrollMap.has(c.id))
    .map((c) => ({ ...c, enrollment: enrollMap.get(c.id)! }));

  return { enrolledCourses, catalog, completedIds };
}

export async function validateCouponCode(code: string, courseId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) return null;
  if (data.scope === "specific" && data.course_id !== courseId) return null;
  if (data.max_uses && data.current_uses >= data.max_uses) return null;
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return null;
  return data as {
    id: string;
    code: string;
    discount_type: "percent" | "flat";
    discount_value: number;
  };
}

export async function enrollStudentInCourse(params: {
  userId: string;
  courseId: string;
  priceCents: number;
  discountCents: number;
}) {
  const supabase = createClient();
  const finalCents = Math.max(0, params.priceCents - params.discountCents);
  const { error } = await supabase.from("enrollments").upsert(
    {
      user_id: params.userId,
      course_id: params.courseId,
      amount_paid_cents: finalCents,
      discount_cents: params.discountCents,
      status: "paid",
      gateway: finalCents === 0 ? "free" : "checkout",
    },
    { onConflict: "user_id,course_id" }
  );
  if (error) throw new Error(error.message);
}

export async function fetchLessonQuestionsPublic(lessonId: string): Promise<StudentLessonQuestion[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("lesson_questions")
    .select("id, student_email, question_text, reply_text, is_answered, is_pinned, created_at")
    .eq("lesson_id", lessonId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });
  return (data ?? []) as StudentLessonQuestion[];
}

export async function postLessonQuestion(params: {
  courseId: string;
  lessonId: string;
  studentEmail: string;
  questionText: string;
}) {
  const supabase = createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("academy_id")
    .eq("id", params.courseId)
    .single();
  if (!course) throw new Error("Course not found");

  const { error } = await supabase.from("lesson_questions").insert({
    academy_id: course.academy_id,
    lesson_id: params.lessonId,
    student_email: params.studentEmail,
    question_text: params.questionText.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function fetchQuizzesForCourse(courseId: string): Promise<CourseQuiz[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("quizzes")
    .select("id, title, passing_pct, time_limit_mins, max_attempts, show_answers, questions")
    .eq("course_id", courseId)
    .order("created_at", { ascending: true });
  return (data ?? []) as CourseQuiz[];
}

export async function fetchApprovedReviewsForCourse(courseId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("course_reviews")
    .select("id, student_name, rating, review_text, created_at")
    .eq("course_id", courseId)
    .in("status", ["approved", "featured"])
    .order("created_at", { ascending: false });
  return data ?? [];
}

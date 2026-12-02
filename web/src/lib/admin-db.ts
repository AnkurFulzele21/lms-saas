import { createClient } from "@/lib/supabase/client";

export interface StudentProfile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: "student" | "support" | "instructor" | "super_admin";
  is_banned: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface EnrollmentRecord {
  id: string;
  user_id: string;
  course_id: string;
  amount_paid_cents: number;
  discount_cents: number;
  tax_cents: number;
  status: "paid" | "pending" | "failed" | "refunded";
  gateway: string;
  gateway_payment_id: string | null;
  expires_at: string | null;
  enrolled_at: string;
  profiles?: { email: string; full_name: string | null } | null;
  courses?: { title: string } | null;
}

export interface CouponRecord {
  id: string;
  academy_id: string;
  code: string;
  discount_type: "percent" | "flat";
  discount_value: number;
  min_order_cents: number;
  max_uses: number | null;
  current_uses: number;
  one_per_student: boolean;
  scope: "all" | "specific";
  course_id: string | null;
  expires_at: string | null;
  is_active: boolean;
}

export interface BundleRecord {
  id: string;
  academy_id: string;
  title: string;
  description: string | null;
  price_cents: number;
  course_ids: string[];
  is_active: boolean;
}

export interface QuizQuestion {
  prompt: string;
  type: "mcq" | "true_false";
  options: string[];
  correctIndex: number;
}

export interface QuizRecord {
  id: string;
  academy_id: string;
  course_id: string | null;
  title: string;
  passing_pct: number;
  time_limit_mins: number;
  max_attempts: number;
  shuffle_questions: boolean;
  show_answers: boolean;
  questions: QuizQuestion[];
}

export interface CertificateSettingsRecord {
  academy_id: string;
  auto_issue: boolean;
  org_name: string;
  logo_url: string;
  signature_url: string;
  border_style: string;
  enable_qr_verification: boolean;
}

export interface LessonQuestionRecord {
  id: string;
  academy_id: string;
  lesson_id: string | null;
  student_email: string;
  question_text: string;
  reply_text: string | null;
  is_answered: boolean;
  is_pinned: boolean;
  created_at: string;
}

export interface CourseReviewRecord {
  id: string;
  academy_id: string;
  course_id: string | null;
  student_name: string;
  rating: number;
  review_text: string;
  status: "pending" | "approved" | "featured" | "hidden";
  created_at: string;
}

export interface PlatformSettingsRecord {
  academy_id: string;
  platform_name: string;
  tagline: string;
  support_email: string;
  whatsapp_link: string;
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_link: string;
  seo_title: string;
  seo_description: string;
  ga_id: string;
  meta_pixel_id: string;
  payment_mode: "test" | "live";
  default_currency: string;
  business_name: string;
  gstin: string;
  business_address: string;
  r2_url_expiry_hours: number;
  max_upload_mb: number;
  email_templates: {
    welcome: { enabled: boolean; subject: string };
    receipt: { enabled: boolean; subject: string };
    certificate: { enabled: boolean; subject: string };
    inactive: { enabled: boolean; subject: string };
  };
  maintenance_mode: boolean;
  single_device_login: boolean;
}

export interface AuditLogRecord {
  id: string;
  actor_email: string;
  action: string;
  details: string | null;
  created_at: string;
}

export async function logAdminAction(
  academyId: string,
  actorEmail: string,
  action: string,
  details?: string
) {
  const supabase = createClient();
  await supabase.from("admin_audit_logs").insert({
    academy_id: academyId,
    actor_email: actorEmail,
    action,
    details: details ?? null,
  });
}

export async function fetchStudentsDirectory(): Promise<StudentProfile[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, role, is_banned, created_at, last_login_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as StudentProfile[];
}

export async function fetchAllEnrollments(): Promise<EnrollmentRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("enrollments")
    .select(
      "id, user_id, course_id, amount_paid_cents, discount_cents, tax_cents, status, gateway, gateway_payment_id, expires_at, enrolled_at, profiles(email, full_name), courses(title)"
    )
    .order("enrolled_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as EnrollmentRecord[];
}

export async function manualEnrollStudent(userId: string, courseId: string, daysValid?: number) {
  const supabase = createClient();
  const expiresAt =
    daysValid && daysValid > 0
      ? new Date(Date.now() + daysValid * 86400_000).toISOString()
      : null;

  const { error } = await supabase.from("enrollments").upsert(
    {
      user_id: userId,
      course_id: courseId,
      amount_paid_cents: 0,
      status: "paid",
      gateway: "manual_override",
      expires_at: expiresAt,
    },
    { onConflict: "user_id,course_id" }
  );
  if (error) throw new Error(error.message);
}

export async function revokeEnrollment(enrollmentId: string) {
  const supabase = createClient();
  const { error } = await supabase.from("enrollments").delete().eq("id", enrollmentId);
  if (error) throw new Error(error.message);
}

export async function toggleStudentBan(userId: string, isBanned: boolean) {
  const supabase = createClient();
  const { error } = await supabase.from("profiles").update({ is_banned: isBanned }).eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function updateUserRole(
  userId: string,
  role: "student" | "support" | "instructor" | "super_admin"
) {
  const supabase = createClient();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function fetchCoupons(academyId: string): Promise<CouponRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .eq("academy_id", academyId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as CouponRecord[];
}

export async function createCoupon(payload: {
  academy_id: string;
  code: string;
  discount_type: "percent" | "flat";
  discount_value: number;
  min_order_cents: number;
  max_uses: number | null;
  one_per_student: boolean;
  scope: "all" | "specific";
  course_id: string | null;
  expires_at: string | null;
}) {
  const supabase = createClient();
  const { error } = await supabase.from("coupons").insert({
    ...payload,
    code: payload.code.trim().toUpperCase(),
  });
  if (error) throw new Error(error.message);
}

export async function deleteCoupon(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchBundles(academyId: string): Promise<BundleRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("course_bundles")
    .select("*")
    .eq("academy_id", academyId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as BundleRecord[];
}

export async function createBundle(payload: {
  academy_id: string;
  title: string;
  description: string;
  price_cents: number;
  course_ids: string[];
}) {
  const supabase = createClient();
  const { error } = await supabase.from("course_bundles").insert(payload);
  if (error) throw new Error(error.message);
}

export async function deleteBundle(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("course_bundles").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchQuizzes(academyId: string): Promise<QuizRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("quizzes")
    .select("*")
    .eq("academy_id", academyId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as QuizRecord[];
}

export async function createQuiz(payload: Omit<QuizRecord, "id">) {
  const supabase = createClient();
  const { error } = await supabase.from("quizzes").insert(payload);
  if (error) throw new Error(error.message);
}

export async function deleteQuiz(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("quizzes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchCertificateSettings(
  academyId: string
): Promise<CertificateSettingsRecord> {
  const supabase = createClient();
  const { data } = await supabase
    .from("certificate_settings")
    .select("*")
    .eq("academy_id", academyId)
    .maybeSingle();

  return (
    (data as CertificateSettingsRecord | null) ?? {
      academy_id: academyId,
      auto_issue: true,
      org_name: "CourseForge Academy",
      logo_url: "",
      signature_url: "",
      border_style: "minimal-charcoal",
      enable_qr_verification: true,
    }
  );
}

export async function saveCertificateSettings(payload: CertificateSettingsRecord) {
  const supabase = createClient();
  const { error } = await supabase
    .from("certificate_settings")
    .upsert({ ...payload, updated_at: new Date().toISOString() }, { onConflict: "academy_id" });
  if (error) throw new Error(error.message);
}

export async function fetchLessonQuestions(academyId: string): Promise<LessonQuestionRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("lesson_questions")
    .select("*")
    .eq("academy_id", academyId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as LessonQuestionRecord[];
}

export async function replyLessonQuestion(id: string, replyText: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from("lesson_questions")
    .update({ reply_text: replyText.trim(), is_answered: true })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function togglePinQuestion(id: string, isPinned: boolean) {
  const supabase = createClient();
  const { error } = await supabase.from("lesson_questions").update({ is_pinned: isPinned }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteLessonQuestion(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("lesson_questions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchReviews(academyId: string): Promise<CourseReviewRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("course_reviews")
    .select("*")
    .eq("academy_id", academyId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as CourseReviewRecord[];
}

export async function updateReviewStatus(
  id: string,
  status: "pending" | "approved" | "featured" | "hidden"
) {
  const supabase = createClient();
  const { error } = await supabase.from("course_reviews").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchPlatformSettings(academyId: string): Promise<PlatformSettingsRecord> {
  const supabase = createClient();
  const { data } = await supabase
    .from("platform_settings")
    .select("*")
    .eq("academy_id", academyId)
    .maybeSingle();

  return (
    (data as PlatformSettingsRecord | null) ?? {
      academy_id: academyId,
      platform_name: "CourseForge",
      tagline: "Build & ship real SaaS products fast",
      support_email: "",
      whatsapp_link: "",
      announcement_enabled: false,
      announcement_text: "",
      announcement_link: "",
      seo_title: "CourseForge LMS",
      seo_description: "Learn to build and ship production SaaS apps fast.",
      ga_id: "",
      meta_pixel_id: "",
      payment_mode: "test",
      default_currency: "USD",
      business_name: "",
      gstin: "",
      business_address: "",
      r2_url_expiry_hours: 2,
      max_upload_mb: 500,
      email_templates: {
        welcome: { enabled: true, subject: "Welcome to CourseForge!" },
        receipt: { enabled: true, subject: "Your Course Purchase Receipt" },
        certificate: { enabled: true, subject: "Congrats! Your Certificate is Ready" },
        inactive: { enabled: false, subject: "Ready to continue your next lesson?" },
      },
      maintenance_mode: false,
      single_device_login: false,
    }
  );
}

export async function savePlatformSettings(payload: PlatformSettingsRecord) {
  const supabase = createClient();
  const { error } = await supabase
    .from("platform_settings")
    .upsert({ ...payload, updated_at: new Date().toISOString() }, { onConflict: "academy_id" });
  if (error) throw new Error(error.message);
}

export async function fetchAuditLogs(academyId: string): Promise<AuditLogRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("admin_audit_logs")
    .select("id, actor_email, action, details, created_at")
    .eq("academy_id", academyId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []) as AuditLogRecord[];
}

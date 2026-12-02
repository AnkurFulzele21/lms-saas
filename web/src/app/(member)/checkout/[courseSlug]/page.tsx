"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import type { CourseItem } from "@/lib/lms-data";
import { fetchCourseById, getCurrentUser } from "@/lib/lms-db";
import { validateCouponCode } from "@/lib/student-db";

export default function CourseCheckoutPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [couponInput, setCouponInput] = useState(searchParams.get("coupon") || "");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountCents: number;
  } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [dbCourse, user] = await Promise.all([fetchCourseById(courseSlug), getCurrentUser()]);
        if (!user) {
          router.push(`/login?next=/checkout/${courseSlug}`);
          return;
        }
        setUserEmail(user.email || "");
        setUserName((user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "");
        setCourse(dbCourse);

        const initialCoupon = searchParams.get("coupon");
        if (dbCourse && initialCoupon) {
          const found = await validateCouponCode(initialCoupon, dbCourse.id);
          if (found) {
            const baseCents = dbCourse.price * 100;
            const disc =
              found.discount_type === "percent"
                ? Math.round((baseCents * found.discount_value) / 100)
                : found.discount_value * 100;
            setAppliedCoupon({ code: found.code, discountCents: Math.min(baseCents, disc) });
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [courseSlug, router, searchParams]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-[#F5F4F0] text-[14px] text-[#6E6D6A]">
        <Loader2 className="h-5 w-5 animate-spin" />
        Preparing secure checkout...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] p-6 text-center">
        <p className="text-lg font-semibold text-[#18181B]">Course not found</p>
        <Link href="/courses" className="mt-4 rounded-xl bg-[#18181B] px-4 py-2 text-[13px] text-white">
          Back to Courses
        </Link>
      </div>
    );
  }

  const priceCents = course.price * 100;
  const discountCents = appliedCoupon?.discountCents || 0;
  const finalCents = Math.max(0, priceCents - discountCents);
  const finalPrice = finalCents / 100;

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

  async function handlePayNow() {
    if (!course) return;
    setProcessing(true);
    try {
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: course.id,
          couponCode: appliedCoupon?.code || null,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        toast.error(orderData.error || "Could not create order");
        return;
      }

      if (orderData.freeUnlocked) {
        toast.success("Course unlocked! Launching player...");
        router.push(`/learn/${course.slug}`);
        return;
      }

      // Live / Test Razorpay Checkout popup when keys are configured
      if (!orderData.testMode && orderData.razorpayOrderId && orderData.keyId) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Razorpay Checkout"));
          document.body.appendChild(script);
        });

        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;
        const rzp = new RazorpayCtor({
          key: orderData.keyId,
          amount: orderData.amount,
          currency: orderData.currency,
          name: "CourseForge Academy",
          description: orderData.courseTitle,
          order_id: orderData.razorpayOrderId,
          prefill: { email: userEmail, name: userName },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: orderData.orderId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            if (verifyRes.ok) {
              toast.success("Payment verified! Welcome to the course.");
              router.push(`/learn/${course.slug}`);
            } else {
              toast.error("Verification pending — webhook will unlock access shortly.");
            }
          },
        });
        rzp.open();
        return;
      }

      // Sandbox Mode confirmation when Razorpay keys are placeholders
      const verifyRes = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderData.orderId,
          testModeConfirm: true,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        toast.error(verifyData.error || "Payment verification failed");
        return;
      }
      toast.success("Payment successful (Sandbox Mode)! Unlocking course...");
      router.push(`/learn/${course.slug}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#18181B]">
      <header className="border-b border-[#EAE8E3] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#18181B] text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">CourseForge Checkout</span>
          </Link>
          <Link
            href={`/courses/${course.slug}`}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6D6A] hover:text-[#18181B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Course
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-6 py-10 lg:grid-cols-12">
        {/* Left: Payment Method & Billing Details */}
        <section className="space-y-5 rounded-3xl border border-[#EAE8E3] bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Complete Your Enrollment</h1>
            <p className="mt-1 text-[13px] text-[#6E6D6A]">
              Instant access to all lessons &amp; future updates right after payment.
            </p>
          </div>

          <div className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4 text-[13px]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8B87]">
              Enrolling Account
            </p>
            <p className="mt-1 font-semibold text-[#18181B]">{userName}</p>
            <p className="text-[#6E6D6A]">{userEmail}</p>
          </div>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#18181B]">
              Select Payment Method (Razorpay)
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(
                [
                  { id: "upi", label: "UPI / GPay", icon: Smartphone },
                  { id: "card", label: "Card", icon: CreditCard },
                  { id: "netbanking", label: "NetBanking", icon: Building2 },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-[13px] font-medium transition ${
                      paymentMethod === m.id
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-[#EAE8E3] bg-[#F7F6F3] text-[#18181B] hover:bg-[#EFECE6]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handlePayNow}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[14px] font-semibold text-white transition hover:bg-[#27272A] disabled:opacity-60"
          >
            {processing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            {finalPrice === 0
              ? "Complete Free Enrollment"
              : `Pay $${finalPrice.toFixed(2)} & Unlock Course`}
          </button>

          <div className="flex items-center justify-center gap-2 text-[12px] text-[#6E6D6A]">
            <ShieldCheck className="h-4 w-4 text-[#18181B]" />
            256-bit SSL encrypted · Webhook-verified instant unlock
          </div>
        </section>

        {/* Right: Order Summary & Promo Code */}
        <aside className="rounded-3xl border border-[#EAE8E3] bg-white p-6 lg:col-span-5">
          <h2 className="text-[15px] font-semibold text-[#18181B]">Order Summary</h2>
          <div className="mt-4 rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
            <p className="text-[15px] font-semibold text-[#18181B]">{course.title}</p>
            <p className="mt-1 text-[12px] text-[#6E6D6A]">
              {course.modules.length} modules ·{" "}
              {course.modules.reduce((s, m) => s + m.lessons.length, 0)} lessons · Lifetime access
            </p>
          </div>

          {/* Coupon Input */}
          <div className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8B87]" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code (e.g. WELCOME20)"
                className="h-9 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] pl-8 pr-3 text-[12.5px] uppercase"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 text-[12px] font-medium hover:bg-[#EFECE6]"
            >
              Apply
            </button>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-[#EAE8E3] pt-4 text-[13.5px]">
            <div className="flex justify-between text-[#6E6D6A]">
              <span>Course Price</span>
              <span className="tabular-nums">${course.price.toFixed(2)}</span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon ({appliedCoupon.code})</span>
                <span className="tabular-nums">-${(discountCents / 100).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#EAE8E3] pt-3 text-[16px] font-semibold text-[#18181B]">
              <span>Total Due</span>
              <span className="tabular-nums">${finalPrice.toFixed(2)}</span>
            </div>
          </div>

          <ul className="mt-5 space-y-2 text-[12px] text-[#6E6D6A]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
              14-day zero-risk money-back guarantee
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
              Verified completion certificate included
            </li>
          </ul>
        </aside>
      </main>
    </div>
  );
}

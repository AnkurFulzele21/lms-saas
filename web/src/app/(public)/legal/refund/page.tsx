import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#18181B]">
      <header className="border-b border-[#EAE8E3] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181B] text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            CourseForge
          </Link>
          <Link href="/" className="text-[13px] text-[#6E6D6A] hover:text-[#18181B]">
            ← Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <article className="space-y-6 rounded-3xl border border-[#EAE8E3] bg-white p-8 sm:p-10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F4F0]">
              <ShieldCheck className="h-5 w-5 text-[#18181B]" />
            </span>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Refund &amp; Cancellation Policy</h1>
              <p className="text-[13px] text-[#6E6D6A]">14-Day Zero-Risk Guarantee</p>
            </div>
          </div>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">1. 14-Day Money-Back Guarantee</h2>
            <p>
              If you are not satisfied with your course purchase, you may request a 100% refund
              within <strong>14 calendar days</strong> of your purchase date (provided less than 40%
              of the course has been completed and no completion certificate has been issued).
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">2. Refund Processing Timeline</h2>
            <p>
              Approved refunds are initiated immediately via Razorpay / Stripe back to your original
              payment method (UPI, Card, or Bank Account) and typically reflect within 5–7 business
              days. Upon refund, access to the refunded course is revoked automatically.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">3. How to Request a Refund</h2>
            <p>
              Email your Order ID and registered email address via our{" "}
              <Link href="/legal/contact" className="font-medium text-[#18181B] underline">
                Contact &amp; Support
              </Link>{" "}
              page.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}

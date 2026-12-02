import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function PrivacyPolicyPage() {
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
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">Legal</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Privacy Policy</h1>
            <p className="mt-1 text-[13px] text-[#6E6D6A]">Last updated: November 2026</p>
          </div>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">1. Information We Collect</h2>
            <p>
              When you create an account or enroll in a course on CourseForge, we collect your full
              name, email address, optional phone number, course progress, and billing metadata
              required to issue GST/tax receipts and completion certificates.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">2. Payments &amp; Security</h2>
            <p>
              All payments are processed securely by Razorpay and/or Stripe. We never store raw
              credit card, debit card, or UPI PIN credentials on our servers. All database records
              are protected by PostgreSQL Row Level Security (RLS).
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">3. Data Deletion &amp; Contact</h2>
            <p>
              You may request deletion or export of your account data at any time by contacting our
              support team via the{" "}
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

import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function TermsOfServicePage() {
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
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Terms of Service</h1>
            <p className="mt-1 text-[13px] text-[#6E6D6A]">Last updated: November 2026</p>
          </div>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">1. Personal License &amp; Anti-Piracy</h2>
            <p>
              Course purchases grant a single-user, non-transferable license for personal learning.
              Sharing account credentials, downloading/redistributing course videos, or bypassing
              video watermarks is strictly prohibited and may result in immediate account suspension.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">2. Access Validity</h2>
            <p>
              Unless specified as a time-limited cohort or subscription, one-time course purchases
              include lifetime access to the enrolled course and its included updates.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#52524E]">
            <h2 className="text-[16px] font-semibold text-[#18181B]">3. Governing Law</h2>
            <p>
              These terms are governed by applicable laws of India. Any billing or access disputes
              can be resolved quickly by contacting{" "}
              <Link href="/legal/contact" className="font-medium text-[#18181B] underline">
                Support
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}

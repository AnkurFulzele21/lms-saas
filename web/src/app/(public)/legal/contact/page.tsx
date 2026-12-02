import Link from "next/link";
import { Mail, MessageCircle, Sparkles } from "lucide-react";

export default function ContactSupportPage() {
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
        <div className="space-y-6 rounded-3xl border border-[#EAE8E3] bg-white p-8 sm:p-10">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">Support</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Contact &amp; Support</h1>
            <p className="mt-1 text-[14px] text-[#6E6D6A]">
              Need help with course access, GST invoices, or refunds? We reply within 24 hours.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-5">
              <Mail className="h-5 w-5 text-[#18181B]" />
              <h2 className="mt-3 text-[15px] font-semibold">Email Support</h2>
              <p className="mt-1 text-[13px] text-[#6E6D6A]">support@courseforge.dev</p>
            </div>
            <div className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-5">
              <MessageCircle className="h-5 w-5 text-[#18181B]" />
              <h2 className="mt-3 text-[15px] font-semibold">Community &amp; Q&amp;A</h2>
              <p className="mt-1 text-[13px] text-[#6E6D6A]">
                Post directly inside any lesson&apos;s Q&amp;A tab for fast instructor replies.
              </p>
            </div>
          </div>

          <div className="border-t border-[#EAE8E3] pt-4 text-[12.5px] text-[#6E6D6A]">
            Operating Entity: CourseForge Academy (@AnkurBuilds) · Digital Education Services (SAC 999293)
          </div>
        </div>
      </main>
    </div>
  );
}

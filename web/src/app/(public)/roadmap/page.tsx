"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

const UPCOMING_TRACKS = [
  {
    status: "In Production",
    title: "Cloudflare R2 + Workers Media Pipeline",
    desc: "Build zero-egress video streaming, presigned uploads, and edge caching for SaaS apps.",
  },
  {
    status: "Next Up",
    title: "AI Agents & n8n Growth Automation",
    desc: "Automate viral content research, lead capture, and customer onboarding end-to-end.",
  },
  {
    status: "Planned",
    title: "0 to $10k MRR Indie Distribution Playbook",
    desc: "Build in public on X, launch micro-freebies, and convert readers with automated newsletters.",
  },
];

export default function RoadmapWaitlistPage() {
  const [email, setEmail] = useState("");
  const [interest, setInterest] = useState(UPCOMING_TRACKS[0].title);
  const [joined, setJoined] = useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) return;
    const supabase = createClient();
    const { error } = await supabase.from("waitlist_leads").insert({
      email: email.trim(),
      source: "roadmap",
      course_interest: interest,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setJoined(true);
    setEmail("");
    toast.success("You're on the waitlist!");
  }

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#18181B]">
      <header className="border-b border-[#EAE8E3] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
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

      <main className="mx-auto max-w-5xl px-6 py-14">
        <div className="max-w-2xl">
          <span className="rounded-full border border-[#E5E3DC] bg-white px-3 py-1 text-[11.5px] font-medium text-[#52524E]">
            Public Roadmap &amp; Early Access
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">Upcoming Courses &amp; Waitlist</h1>
          <p className="mt-2 text-[15px] text-[#6E6D6A]">
            Join the waitlist to get early-bird pricing and free starter guides the moment new tracks drop.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {UPCOMING_TRACKS.map((t) => (
            <div key={t.title} className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <span className="rounded-full bg-[#F5F4F0] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B]">
                {t.status}
              </span>
              <h2 className="mt-3 text-[16px] font-semibold text-[#18181B]">{t.title}</h2>
              <p className="mt-1.5 text-[13px] text-[#6E6D6A]">{t.desc}</p>
            </div>
          ))}
        </div>

        <section className="mt-10 rounded-3xl border border-[#18181B] bg-white p-7 sm:p-9">
          {joined ? (
            <div className="flex items-center gap-3 text-[15px] font-medium text-[#18181B]">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              You&apos;re on the early-access list! We&apos;ll email you before launch.
            </div>
          ) : (
            <form onSubmit={handleJoin} className="grid gap-3 sm:grid-cols-12">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-4 text-[13.5px] sm:col-span-5"
              />
              <select
                value={interest}
                onChange={(e) => setInterest(e.target.value)}
                className="h-11 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px] sm:col-span-4"
              >
                {UPCOMING_TRACKS.map((t) => (
                  <option key={t.title} value={t.title}>
                    {t.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-5 text-[13px] font-medium text-white sm:col-span-3"
              >
                Join Waitlist
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}

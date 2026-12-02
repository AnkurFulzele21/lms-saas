"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Database,
  Layers,
  Loader2,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import type { CourseItem } from "@/lib/lms-data";
import { fetchPublishedCatalog } from "@/lib/lms-db";

const CURRICULUM_PHASES = [
  {
    id: "mindset",
    badge: "Phase 01 · 15 mins",
    title: "The Builder Mindset",
    subtitle: "Stop thinking like a corporate employee. Start shipping like a solo founder.",
    points: [
      "Why 80% of traditional CS theory slows indie founders down",
      "How to pick SaaS ideas people already pay for instead of building in the dark",
      "The 48-hour MVP loop: ship ugly, validate fast, polish only what sells",
      "How to build in public on X so your first users arrive before launch day",
    ],
  },
  {
    id: "fundamentals",
    badge: "Phase 02 · 1h 15m",
    title: "The 20% Fundamentals for AI Coding",
    subtitle: "Understand just enough code to direct AI agents like a senior engineer.",
    points: [
      "How the web actually works: HTTP, DNS, cookies, APIs, and environment variables",
      "Modern React, TypeScript & Tailwind CSS patterns without memorizing syntax",
      "Spec-first vibe coding: how to prompt AI without creating spaghetti code",
      "Debugging real browser, server, and database errors in minutes instead of days",
    ],
  },
  {
    id: "saas",
    badge: "Phase 03 · 10+ hours",
    title: "Your First Production SaaS",
    subtitle: "Build, connect, and deploy a real multi-tenant LMS SaaS from scratch.",
    points: [
      "Frontend & Routing: Next.js App Router, shadcn/ui, clean monochrome design systems",
      "Database & Auth: Supabase PostgreSQL, Row Level Security (RLS), SSR cookie sessions",
      "Cloud Video Hosting: Cloudflare R2 private buckets, presigned upload & streaming URLs",
      "Monetization & Launch: Stripe Checkout, idempotent webhooks, custom domains & Vercel",
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: "Do I need prior coding experience to start?",
    a: "No. Everything is explained from first principles in plain English. Whether you're a complete beginner, designer, marketer, or developer wanting to ship faster with AI, you'll follow along step by step.",
  },
  {
    q: "Why learn fundamentals if AI tools can write the code?",
    a: "AI is incredible at writing code fast, but it can't architect your database security, debug a broken webhook, or fix a bad schema unless you understand how the pieces fit together. We teach the exact 20% that gives you 100% control over AI.",
  },
  {
    q: "How long does it take to build and launch my first SaaS?",
    a: "The core lessons are concise and zero-fluff (~12 hours total). Most builders go from zero to a live, payment-ready SaaS on their own domain in 2 to 4 weeks working part-time.",
  },
  {
    q: "What tech stack is taught in the courses?",
    a: "One unified, modern TypeScript stack used by top indie founders: Next.js (App Router), React, Tailwind CSS, Supabase (PostgreSQL + Auth + RLS), Cloudflare R2 for zero-egress media storage, and Stripe for payments.",
  },
  {
    q: "Is this a recurring monthly subscription?",
    a: "No. You pay once and get lifetime access to the curriculum, source templates, and future stack updates—no surprise monthly bills.",
  },
  {
    q: "What if I get stuck while building my project?",
    a: "Every lesson includes production-tested code patterns, SQL migrations, and clear troubleshooting checklists so you never stay blocked on setup or permissions.",
  },
];

export default function LandingCatalogPage() {
  const [query, setQuery] = useState("");
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    fetchPublishedCatalog()
      .then((dbCourses) => {
        setCourses(dbCourses);
        setDbError(null);
      })
      .catch((err) => {
        setDbError(err instanceof Error ? err.message : "Could not load courses from Supabase");
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = courses.filter((c) => {
    if (!query.trim()) return true;
    return (
      c.title.toLowerCase().includes(query.toLowerCase()) ||
      c.subtitle.toLowerCase().includes(query.toLowerCase())
    );
  });

  const totalDbLessons = courses.reduce(
    (s, c) => s + c.modules.reduce((ms, m) => ms + m.lessons.length, 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#18181B]">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#EAE8E3] bg-[#F5F4F0]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#18181B] text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">CourseForge</span>
          </Link>

          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-[#6E6D6A] md:flex">
            <a href="#curriculum" className="transition hover:text-[#18181B]">
              Curriculum
            </a>
            <a href="#catalog" className="transition hover:text-[#18181B]">
              Catalog
            </a>
            <a href="#pricing" className="transition hover:text-[#18181B]">
              Pricing
            </a>
            <a href="#faq" className="transition hover:text-[#18181B]">
              FAQ
            </a>
            <Link href="/dashboard" className="transition hover:text-[#18181B]">
              Student Portal
            </Link>
            <Link href="/admin" className="transition hover:text-[#18181B]">
              Instructor Studio
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-xl border border-[#E5E3DC] bg-white px-4 py-2 text-[13px] font-medium text-[#18181B] transition hover:bg-[#EFECE6]"
            >
              Sign in
            </Link>
            <a
              href="#pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#27272A]"
            >
              Start Building
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* 1. HERO SECTION (CodeFast-inspired conversion copy + Tasker monochrome UI) */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-14 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E3DC] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#52524E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#18181B]" />
              Learn to code &amp; ship SaaS in weeks, not years
            </div>

            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-[#18181B] sm:text-[54px] sm:leading-[1.06]">
              Skip the fluff. Build and launch your own SaaS fast.
            </h1>

            <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-[#6E6D6A]">
              Traditional bootcamps train you to pass corporate interviews.{" "}
              <strong className="font-medium text-[#18181B]">CourseForge</strong> teaches you like an
              entrepreneur—focusing strictly on the 20% of Next.js, Supabase, Cloudflare R2, Stripe,
              and AI vibe-coding required to ship real products and get paying users.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#27272A]"
              >
                Get Instant Access
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5E3DC] bg-white px-5 py-3.5 text-[14px] font-medium text-[#18181B] transition hover:bg-[#EFECE6]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Browse Live Catalog
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-[#6E6D6A]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
                Pay once, own forever
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
                Beginner &amp; AI-friendly
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#18181B]" />
                14-day money-back guarantee
              </span>
            </div>
          </div>

          {/* Right Live Platform Snapshot Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#EAE8E3] bg-white p-6 shadow-[0_14px_40px_-20px_rgba(24,24,27,0.14)]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#6E6D6A]">Production Stack Included</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F4F0] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B]">
                  <Database className="h-3 w-3" />
                  {dbError ? "DB Setup Needed" : "Live Supabase DB"}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                  <p className="text-[11.5px] text-[#6E6D6A]">Published Courses</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{courses.length}</p>
                  <p className="mt-1 text-[11px] text-[#6E6D6A]">Live in PostgreSQL</p>
                </div>
                <div className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-4">
                  <p className="text-[11.5px] text-[#6E6D6A]">Active Lessons</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{totalDbLessons}</p>
                  <p className="mt-1 text-[11px] text-[#6E6D6A]">Ready to stream</p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 rounded-2xl border border-[#EAE8E3] p-4">
                {[
                  "Next.js 16 App Router + TypeScript + Tailwind v4",
                  "Supabase Auth + PostgreSQL Row Level Security",
                  "Cloudflare R2 private zero-egress video hosting",
                  "Stripe Checkout + idempotent enrollment webhooks",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-[13px] text-[#3F3F46]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#18181B]" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PAIN / AGITATION SECTION ("Why most builders stay stuck") */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="rounded-3xl border border-[#EAE8E3] bg-white p-7 sm:p-10">
          <div className="max-w-2xl">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">
              The Problem
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              You have a SaaS idea. Why hasn&apos;t it shipped yet?
            </h2>
            <p className="mt-2 text-[14.5px] leading-relaxed text-[#6E6D6A]">
              Most aspiring founders don&apos;t fail because they lack ambition—they get trapped in
              endless tutorials that never connect into a real product.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Clock,
                title: "Months of theory, zero launches",
                desc: "40-hour courses spend weeks on binary trees and syntax trivia—leaving you still unable to wire up login, a database, and a Stripe button.",
              },
              {
                icon: Terminal,
                title: "Vibe-coding hits a wall in production",
                desc: "Prompting AI gets you a pretty mockup in 10 minutes, then everything breaks when you hit PostgreSQL RLS, auth cookies, or cloud storage.",
              },
              {
                icon: Layers,
                title: "Decision fatigue across 50 tools",
                desc: "You waste weekends comparing frameworks, ORMs, and hosting providers instead of mastering one proven stack and shipping.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-5"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAE8E3] bg-white text-[#18181B]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="mt-4 text-[15.5px] font-semibold text-[#18181B]">{item.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6E6D6A]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. COMPARISON SECTION (Traditional Bootcamps vs CourseForge Way) */}
      <section className="mx-auto max-w-6xl px-6 py-8">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-[#EAE8E3] bg-[#EFECE6]/70 p-7">
            <span className="inline-block rounded-full border border-[#DEDBD2] bg-[#F7F6F3] px-3 py-1 text-[11.5px] font-medium text-[#6E6D6A]">
              The Old Way
            </span>
            <h3 className="mt-4 text-xl font-semibold text-[#52524E]">
              Traditional Bootcamps &amp; Random YouTube
            </h3>
            <ul className="mt-5 space-y-3 text-[13.5px] text-[#6E6D6A]">
              {[
                "6+ months of academic theory before building anything real",
                "Outdated tutorials that break on modern Next.js & React",
                "Zero coverage of Stripe webhooks, RLS security, or cloud video",
                "Teaches you to memorize syntax instead of directing AI agents",
                "Ends with a to-do app nobody would ever pay $1 for",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-[#8C8B87]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-[#18181B] bg-white p-7 shadow-[0_14px_40px_-24px_rgba(24,24,27,0.2)]">
            <span className="inline-block rounded-full bg-[#18181B] px-3 py-1 text-[11.5px] font-medium text-white">
              The CourseForge Way
            </span>
            <h3 className="mt-4 text-xl font-semibold text-[#18181B]">
              Entrepreneur-First SaaS Engineering
            </h3>
            <ul className="mt-5 space-y-3 text-[13.5px] text-[#3F3F46]">
              {[
                "Learn the exact 20% of full-stack dev that powers 100% of indie SaaS",
                "Build a real multi-tenant LMS with Auth, PostgreSQL, R2 & Stripe",
                "Master AI-assisted coding so you ship 5x faster without losing control",
                "Copy-pasteable SQL migrations, API patterns & monochrome UI blocks",
                "Walk away with a live, revenue-ready product deployed on your domain",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#18181B]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. CURRICULUM BREAKDOWN (3 Core Phases like CodeFast) */}
      <section id="curriculum" className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-8 max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">
            The Curriculum
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#18181B]">
            From zero to a live, paying SaaS in 3 practical phases.
          </h2>
          <p className="mt-2 text-[14.5px] text-[#6E6D6A]">
            Short, punchy lessons designed for momentum. Watch a 10-minute video, build the feature
            in your own repo, and move straight to the next milestone.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {CURRICULUM_PHASES.map((phase) => (
            <div
              key={phase.id}
              className="flex flex-col justify-between rounded-3xl border border-[#EAE8E3] bg-white p-6"
            >
              <div>
                <span className="inline-block rounded-full border border-[#E5E3DC] bg-[#F7F6F3] px-3 py-1 text-[11.5px] font-medium text-[#52524E]">
                  {phase.badge}
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#18181B]">
                  {phase.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6E6D6A]">
                  {phase.subtitle}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-[#EAE8E3] pt-5 text-[13px] text-[#3F3F46]">
                  {phase.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#18181B]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. LIVE COURSE CATALOG (100% Real Supabase Data) */}
      <section id="catalog" className="mx-auto max-w-6xl px-6 py-10">
        <div className="rounded-3xl border border-[#EAE8E3] bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#EAE8E3] pb-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Live Course Catalog</h2>
              <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
                Published courses fetched directly from your Supabase PostgreSQL database.
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search courses..."
                className="h-10 w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] pl-9 pr-3 text-[13px] placeholder:text-[#8C8B87] focus:border-[#18181B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {dbError && (
            <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-800">
              <strong>Supabase Error:</strong> {dbError}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-[13.5px] text-[#6E6D6A]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading live courses from Supabase...
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#D4D1C7] bg-[#F7F6F3] p-12 text-center">
              <p className="text-[15px] font-semibold text-[#18181B]">No published courses yet</p>
              <p className="mt-1 text-[13px] text-[#6E6D6A]">
                Publish your first course in the Instructor Studio and it will appear here live.
              </p>
              <Link
                href="/admin"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#27272A]"
              >
                Open Instructor Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((course) => {
                const lessonCount = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
                return (
                  <article
                    key={course.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#EAE8E3] bg-[#F7F6F3] p-5 transition hover:border-[#D4D1C7] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-[#E5E3DC] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#52524E]">
                          Published
                        </span>
                        <span className="text-[14px] font-semibold tabular-nums text-[#18181B]">
                          ${course.price}
                        </span>
                      </div>

                      <h3 className="mt-4 text-[17px] font-semibold leading-snug tracking-tight text-[#18181B]">
                        {course.title}
                      </h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-[#6E6D6A]">
                        {course.subtitle}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-[#EAE8E3] pt-4">
                      <div className="flex items-center justify-between text-[12px] text-[#6E6D6A]">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" />
                          {lessonCount} lessons
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {course.totalDuration}
                        </span>
                      </div>

                      <Link
                        href={`/courses/${course.id}`}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] py-2.5 text-[13px] font-medium text-white transition hover:bg-[#27272A]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Open Course Player
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 6. MAKER'S LETTER (Marc Lou / CodeFast personal story block) */}
      <section className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-3xl border border-[#EAE8E3] bg-white p-7 sm:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#18181B] text-sm font-semibold text-white">
              AB
            </div>
            <div>
              <p className="text-[14.5px] font-semibold text-[#18181B]">Hey, I&apos;m Ankur 👋</p>
              <p className="text-[12.5px] text-[#6E6D6A]">Founder of CourseForge · @AnkurBuilds</p>
            </div>
          </div>

          <div className="mt-5 space-y-4 text-[14.5px] leading-relaxed text-[#52524E]">
            <p>
              A few years ago, building a SaaS meant hiring a full engineering team or spending 12
              months grinding through dry computer-science lectures.
            </p>
            <p>
              Today, one builder with AI coding tools and the right production stack can ship a real
              product in a single weekend—<strong className="font-medium text-[#18181B]">if</strong>{" "}
              they know how auth, databases, cloud storage, and payments actually wire together.
            </p>
            <p>
              That&apos;s why I built <strong className="font-medium text-[#18181B]">CourseForge</strong>:
              no 40-hour filler, no toy examples. We build real production SaaS architecture together
              so you can turn your next idea into live software people pay for.
            </p>
          </div>
        </div>
      </section>

      {/* 7. PRICING SECTION (One-Time Payment + Bundle like CodeFast) */}
      <section id="pricing" className="mx-auto max-w-5xl px-6 py-12">
        <div className="text-center">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">
            Simple Pricing
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#18181B]">
            Pay once. Build SaaS products for life.
          </h2>
          <p className="mt-2 text-[14.5px] text-[#6E6D6A]">
            No recurring subscriptions. Instant access to the full curriculum and templates.
          </p>
        </div>

        <div className="mt-9 grid gap-6 md:grid-cols-2">
          {/* Tier 1: Course Only */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#EAE8E3] bg-white p-7">
            <div>
              <span className="inline-block rounded-full border border-[#E5E3DC] bg-[#F7F6F3] px-3 py-1 text-[11.5px] font-medium text-[#52524E]">
                Course Access
              </span>
              <h3 className="mt-4 text-xl font-semibold text-[#18181B]">Builder Pass</h3>
              <p className="mt-1 text-[13px] text-[#6E6D6A]">
                Everything you need to learn full-stack SaaS &amp; AI vibe-coding from scratch.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">$169</span>
                <span className="text-[13px] text-[#6E6D6A]">USD · one-time</span>
              </div>

              <ul className="mt-6 space-y-2.5 text-[13.5px] text-[#3F3F46]">
                {[
                  "Full 3-phase video curriculum (12+ hours)",
                  "Next.js, Supabase RLS, Cloudflare R2 & Stripe walkthroughs",
                  "AI vibe-coding prompts & debugging workflows",
                  "Lifetime access & future stack updates",
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#18181B]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/login"
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl border border-[#18181B] bg-white py-3 text-[13.5px] font-medium text-[#18181B] transition hover:bg-[#F7F6F3]"
            >
              Get Builder Pass
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Tier 2: Course + Starter Boilerplate Bundle */}
          <div className="relative flex flex-col justify-between rounded-3xl border-2 border-[#18181B] bg-white p-7 shadow-[0_18px_48px_-24px_rgba(24,24,27,0.22)]">
            <span className="absolute -top-3 right-6 rounded-full bg-[#18181B] px-3 py-1 text-[11px] font-medium text-white">
              Most Popular
            </span>

            <div>
              <span className="inline-block rounded-full bg-[#F5F4F0] px-3 py-1 text-[11.5px] font-medium text-[#18181B]">
                Course + Production Boilerplate
              </span>
              <h3 className="mt-4 text-xl font-semibold text-[#18181B]">Founder Bundle</h3>
              <p className="mt-1 text-[13px] text-[#6E6D6A]">
                Learn the stack and launch twice as fast with our pre-wired multi-tenant boilerplate.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">$299</span>
                <span className="text-[13px] text-[#6E6D6A]">USD · one-time</span>
              </div>

              <ul className="mt-6 space-y-2.5 text-[13.5px] text-[#3F3F46]">
                {[
                  "Everything in Builder Pass",
                  "Complete Multi-Tenant LMS & SaaS Next.js Starter Repo",
                  "Pre-written Supabase SQL schemas & RLS security policies",
                  "Ready-to-deploy Stripe & Cloudflare R2 API routes",
                  "Private builder community & launch feedback",
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#18181B]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/login"
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] py-3 text-[13.5px] font-medium text-white transition hover:bg-[#27272A]"
            >
              Get Founder Bundle
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Money-back Guarantee Strip */}
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#EAE8E3] bg-white px-6 py-4 text-center sm:flex-row sm:text-left">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#18181B]" />
          <p className="text-[13px] text-[#52524E]">
            <strong className="font-semibold text-[#18181B]">14-Day Zero-Risk Guarantee:</strong>{" "}
            Try the curriculum for 14 days. If it doesn&apos;t help you build faster, email us for a
            full refund—no awkward questions.
          </p>
        </div>
      </section>

      {/* 8. FAQ ACCORDION */}
      <section id="faq" className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-8 text-center">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">FAQ</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#18181B]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="divide-y divide-[#EAE8E3] overflow-hidden rounded-3xl border border-[#EAE8E3] bg-white">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition hover:bg-[#F7F6F3]"
                >
                  <span className="text-[14.5px] font-semibold text-[#18181B]">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#6E6D6A] transition-transform ${
                      isOpen ? "rotate-180 text-[#18181B]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-[13.5px] leading-relaxed text-[#6E6D6A]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. FINAL CONVERSION CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-20 pt-6">
        <div className="rounded-[28px] bg-[#18181B] p-8 text-center text-white sm:p-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-[12px] font-medium text-white/90">
            <Code2 className="h-3.5 w-3.5" />
            Ready to ship?
          </span>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Stop watching tutorials. Ship your first SaaS this month.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[14.5px] text-white/70">
            Create your account, explore the curriculum, and launch your own production app with
            Next.js, Supabase, Cloudflare R2, and Stripe.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-[13.5px] font-semibold text-[#18181B] transition hover:bg-[#F5F4F0]"
            >
              Start Learning Now
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-[13.5px] font-medium text-white transition hover:bg-white/10"
            >
              Open Instructor Studio
            </Link>
          </div>
        </div>
      </section>

      {/* Footer with Mandatory Payment-Gateway Legal & Support Links */}
      <footer className="border-t border-[#EAE8E3] bg-[#F5F4F0] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-[12.5px] text-[#6E6D6A] md:flex-row">
          <div className="flex items-center gap-2 font-medium text-[#18181B]">
            <Sparkles className="h-4 w-4" />
            CourseForge LMS · Built by @AnkurBuilds
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/roadmap" className="hover:text-[#18181B]">
              Roadmap &amp; Waitlist
            </Link>
            <Link href="/legal/privacy" className="hover:text-[#18181B]">
              Privacy Policy
            </Link>
            <Link href="/legal/terms" className="hover:text-[#18181B]">
              Terms of Service
            </Link>
            <Link href="/legal/refund" className="hover:text-[#18181B]">
              Refund Policy
            </Link>
            <Link href="/legal/contact" className="hover:text-[#18181B]">
              Contact &amp; Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

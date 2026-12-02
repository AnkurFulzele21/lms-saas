# Multi-Tenant LMS SaaS — From Scratch to Production

We are building a **Multi-Tenant LMS SaaS** (like Teachable / Kajabi / Skool) where **creators (tenants)** sign up, create their own branded school/academy, upload video courses, and sell them to **students**.

## Final Tech Stack
- **Frontend & Full-Stack:** Next.js (App Router, React, TypeScript, Tailwind CSS)
- **Database & Auth:** Supabase (PostgreSQL + Row Level Security + SSR Auth)
- **Payments:** Stripe (Platform SaaS subscriptions for creators + Stripe Checkout / Connect for course sales + Webhooks)
- **Video Hosting:** Mux (Direct browser-to-Mux uploads, adaptive HLS streaming, signed playback tokens)

## Step-by-Step Learning & Build Phases
- [x] **Phase 1 — Project Foundation & Multi-Tenant Architecture** (Next.js App Router, TypeScript, Tailwind, Supabase clients, `.env.example`)
- [x] **Phase 2 — Multi-Tenant Database Schema & RLS** (`supabase/migrations/0001_initial_schema.sql` with `academies`, `profiles`, `courses`, `modules`, `lessons`, `enrollments`, `lesson_progress`)
- [ ] **Phase 3 — Authentication & Tenant Routing** (Supabase SSR Auth, Login/Signup, middleware protection, creator onboarding to create an academy slug like `/a/ankur-builds`)
- [ ] **Phase 4 — Creator Studio (Course & Curriculum Builder)** (Create/edit courses, modules, lessons, drag/reorder, publish drafts)
- [ ] **Phase 5 — Mux Video Pipeline** (Direct upload URLs, Mux webhook to store `playback_id` + duration, gated HLS player)
- [ ] **Phase 6 — Stripe Payments & Webhooks** (Checkout Sessions, webhook verification, idempotent enrollment creation, Creator Pro plan billing)
- [ ] **Phase 7 — Student Course Player & Progress Tracking** (Academy storefront, curriculum sidebar, Mux player, mark lesson complete, progress %)
- [ ] **Phase 8 — Production Hardening & Deployment** (Error boundaries, rate limiting, Vercel + Supabase production setup)

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, GraduationCap, Loader2, Lock, Mail, Sparkles, User } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

export default function LoginSignupPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [role, setRole] = useState<"student" | "instructor">("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleGoogleSignIn() {
    const supabase = createClient();
    const nextPath = role === "instructor" ? "/admin" : "/dashboard";
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) {
      if (error.message.includes("provider is not enabled")) {
        toast.error("Enable Google provider in Supabase Dashboard -> Authentication -> Providers -> Google.");
      } else {
        toast.error(error.message);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/dashboard/settings`,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Password reset link sent to your email!");
        setMode("login");
        return;
      }

      if (password.length < 6) {
        toast.error("Password must be at least 6 characters.");
        return;
      }

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.split("@")[0],
              role,
            },
          },
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        if (!data.session) {
          toast.success("Account created! Check your email to confirm.");
          return;
        }
        toast.success("Welcome to CourseForge!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Signed in!");
      }

      router.push(role === "instructor" ? "/admin" : "/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F5F4F0] p-4 sm:p-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#18181B] text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-[#18181B]">CourseForge</span>
        </Link>
        <Link href="/" className="text-[13px] font-medium text-[#6E6D6A] hover:text-[#18181B]">
          ← Back to Home
        </Link>
      </header>

      <main className="mx-auto my-10 w-full max-w-[440px]">
        <div className="rounded-[24px] border border-[#EAE8E3] bg-white p-7 shadow-[0_20px_50px_-24px_rgba(24,24,27,0.12)] sm:p-8">
          {mode !== "forgot" && (
            <div className="grid grid-cols-2 rounded-xl bg-[#F5F4F0] p-1">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`rounded-lg py-2 text-[13px] font-medium transition ${
                  mode === "login"
                    ? "bg-white text-[#18181B] shadow-xs"
                    : "text-[#6E6D6A] hover:text-[#18181B]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`rounded-lg py-2 text-[13px] font-medium transition ${
                  mode === "signup"
                    ? "bg-white text-[#18181B] shadow-xs"
                    : "text-[#6E6D6A] hover:text-[#18181B]"
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          <div className="mt-6">
            <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
              {mode === "login"
                ? "Welcome back"
                : mode === "signup"
                  ? "Create your account"
                  : "Reset your password"}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
              {mode === "forgot"
                ? "Enter your email and we'll send a password reset link."
                : "Access your enrolled courses, certificates, or instructor studio."}
            </p>
          </div>

          {mode !== "forgot" && (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E5E3DC] bg-white text-[13px] font-medium text-[#18181B] transition hover:bg-[#F7F6F3]"
              >
                Continue with Google
              </button>

              <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#8C8B87]">
                <span className="h-px flex-1 bg-[#EAE8E3]" />
                or continue with email
                <span className="h-px flex-1 bg-[#EAE8E3]" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole("student")}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[12.5px] font-medium transition ${
                    role === "student"
                      ? "border-[#18181B] bg-[#F7F6F3] text-[#18181B]"
                      : "border-[#EAE8E3] bg-white text-[#6E6D6A]"
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => setRole("instructor")}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[12.5px] font-medium transition ${
                    role === "instructor"
                      ? "border-[#18181B] bg-[#F7F6F3] text-[#18181B]"
                      : "border-[#EAE8E3] bg-white text-[#6E6D6A]"
                  }`}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  Instructor
                </button>
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === "signup" && (
              <div>
                <label htmlFor="fullName" className="mb-1 block text-[12.5px] font-medium text-[#3F3F46]">
                  Full Name (prints on your certificates)
                </label>
                <input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your Full Name"
                  required
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 text-[13.5px] focus:border-[#18181B] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1 block text-[12.5px] font-medium text-[#3F3F46]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] pl-9 pr-3.5 text-[13.5px] focus:border-[#18181B] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="password" className="text-[12.5px] font-medium text-[#3F3F46]">
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setMode("forgot")}
                      className="text-[12px] text-[#6E6D6A] hover:text-[#18181B]"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    required
                    className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] pl-9 pr-3.5 text-[13.5px] focus:border-[#18181B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[13.5px] font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {mode === "login"
                    ? "Sign In"
                    : mode === "signup"
                      ? "Create Account"
                      : "Send Reset Link"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-center text-[12.5px] font-medium text-[#6E6D6A] hover:text-[#18181B]"
              >
                ← Back to Sign In
              </button>
            )}
          </form>
        </div>
      </main>

      <footer className="text-center text-[12px] text-[#8C8B87]">
        Secured by Supabase Auth &amp; Row Level Security
      </footer>
    </div>
  );
}

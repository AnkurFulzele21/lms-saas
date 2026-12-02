"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  Compass,
  CreditCard,
  Gift,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Search,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

interface AppShellProps {
  role: "student" | "instructor";
  breadcrumb: string;
  children: React.ReactNode;
}

export function AppShell({ role, breadcrumb, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userName, setUserName] = useState<string>("Account");
  const [initials, setInitials] = useState<string>("U");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        const name = (user.user_metadata?.full_name as string) || user.email || "User";
        setUserName(name);
        setInitials(
          name
            .split(/[\s@]+/)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase() || "")
            .join("") || "U"
        );
      }
    });
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  const studentNav = [
    { label: "My Learning", href: "/dashboard", icon: LayoutDashboard, exact: true },
    { label: "Explore Courses", href: "/courses", icon: Compass },
    { label: "Certificates", href: "/dashboard/certificates", icon: GraduationCap },
    { label: "Referrals", href: "/dashboard/referrals", icon: Gift },
    { label: "Settings & Billing", href: "/dashboard/settings", icon: Settings },
  ];

  const instructorNav = [
    { label: "Overview", href: "/admin", icon: LayoutDashboard, exact: true },
    { label: "Courses", href: "/admin/courses", icon: BookOpen },
    { label: "Students", href: "/admin/students", icon: Users },
    { label: "Payments & Coupons", href: "/admin/payments", icon: CreditCard },
    { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    { label: "Engagement", href: "/admin/engagement", icon: MessageSquareText },
    { label: "Settings", href: "/admin/settings", icon: Settings },
  ];

  const navItems = role === "instructor" ? instructorNav : studentNav;

  return (
    <div className="min-h-screen bg-[#ECEAE4] p-2 sm:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1440px] overflow-hidden rounded-[24px] border border-[#E5E3DC] bg-[#F7F6F3] shadow-[0_20px_60px_-24px_rgba(24,24,27,0.18)]">
        {/* Clean Left Sidebar — No Promo / Upgrade Clutter */}
        <aside className="hidden w-[240px] shrink-0 flex-col justify-between border-r border-[#EAE8E3] bg-[#F5F4F0] p-4 lg:flex">
          <div>
            <Link href="/" className="mb-6 flex items-center gap-2.5 px-2 py-1">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#18181B] text-white shadow-xs">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-[#18181B]">
                CourseForge
              </span>
            </Link>

            <nav className="space-y-1" aria-label="Workspace navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const exact = "exact" in item && item.exact;
                const isActive = exact
                  ? pathname === item.href
                  : item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition ${
                      isActive
                        ? "border border-[#EAE8E3] bg-white font-medium text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                        : "text-[#6E6D6A] hover:bg-[#EFECE6] hover:text-[#18181B]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {role === "instructor" && (
              <div className="mt-6 border-t border-[#EAE8E3] pt-4">
                <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-wider text-[#8C8B87]">
                  Quick Switch
                </p>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-[#6E6D6A] hover:bg-[#EFECE6] hover:text-[#18181B]"
                >
                  <GraduationCap className="h-4 w-4" />
                  Student Portal
                </Link>
                <Link
                  href="/"
                  className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-[#6E6D6A] hover:bg-[#EFECE6] hover:text-[#18181B]"
                >
                  <Compass className="h-4 w-4" />
                  Public Storefront
                </Link>
              </div>
            )}
          </div>

          {/* Clean Profile Footer */}
          <div className="border-t border-[#EAE8E3] pt-3">
            <div className="flex items-center justify-between gap-2 px-1.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-xs font-semibold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[#18181B]">{userName}</p>
                  <p className="truncate text-[11px] text-[#6E6D6A]">
                    {role === "instructor" ? "Super Admin" : "Student"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-[#6E6D6A] transition hover:bg-[#EFECE6] hover:text-[#18181B]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE8E3] bg-[#F7F6F3] px-6 py-3.5">
            <div className="flex items-center gap-2 text-[12.5px] text-[#6E6D6A]">
              <span className="h-2 w-2 rounded-full bg-[#18181B]" />
              <span>Workspace</span>
              <span>/</span>
              <span>CourseForge</span>
              <span>/</span>
              <span className="font-medium text-[#18181B]">{breadcrumb}</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8B87]" />
                <input
                  type="search"
                  placeholder="Search courses, students..."
                  className="h-9 w-64 rounded-xl border border-[#EAE8E3] bg-white pl-9 pr-12 text-[12.5px] text-[#18181B] placeholder:text-[#8C8B87] focus:border-[#18181B] focus:outline-none"
                />
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-[#EAE8E3] bg-[#F5F4F0] px-1.5 py-0.5 text-[10px] font-medium text-[#6E6D6A]">
                  ⌘K
                </kbd>
              </div>
              <button
                type="button"
                aria-label="Notifications"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAE8E3] bg-white text-[#18181B] transition hover:bg-[#EFECE6]"
              >
                <Bell className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#18181B] text-xs font-semibold text-white"
                title="Sign out"
              >
                {initials}
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-5 sm:p-7">{children}</main>
        </div>
      </div>
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string;
  delta: string;
  deltaPositive?: boolean;
  fillRatio: number;
  icon: React.ReactNode;
}

export function KpiCard({
  label,
  value,
  delta,
  deltaPositive = true,
  fillRatio,
  icon,
}: KpiCardProps) {
  const totalBars = 14;
  const filledBars = Math.round(Math.max(0, Math.min(1, fillRatio)) * totalBars);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#EAE8E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-[#6E6D6A]">{label}</span>
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F4F0] text-[#18181B]">
          {icon}
        </span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div>
          <p className="text-[28px] font-semibold leading-none tracking-tight text-[#18181B] tabular-nums">
            {value}
          </p>
          <p className="mt-2 text-[11.5px] text-[#6E6D6A]">
            <span className={deltaPositive ? "font-medium text-[#18181B]" : "font-medium text-[#8C8B87]"}>
              {delta}
            </span>
          </p>
        </div>

        <div className="flex items-end gap-[3px]" aria-hidden="true">
          {Array.from({ length: totalBars }).map((_, i) => (
            <span
              key={i}
              className={`w-[2.5px] rounded-full ${
                i < filledBars ? "h-5 bg-[#27272A]" : "h-5 bg-[#E5E3DC]"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

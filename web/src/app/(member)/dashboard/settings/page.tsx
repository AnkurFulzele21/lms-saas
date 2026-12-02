"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import { createClient } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/lms-db";
import {
  fetchStudentEnrollments,
  fetchStudentProfile,
  type StudentEnrollment,
  updateStudentProfile,
} from "@/lib/student-db";

export default function StudentSettingsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [orders, setOrders] = useState<StudentEnrollment[]>([]);
  const [weeklyReminder, setWeeklyReminder] = useState(true);
  const [qaAlerts, setQaAlerts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!user) return;
        setUserId(user.id);
        setEmail(user.email || "");
        const [profile, enrolls] = await Promise.all([
          fetchStudentProfile(user.id),
          fetchStudentEnrollments(user.id),
        ]);
        if (profile) {
          setFullName(profile.full_name || "");
          setPhone(profile.phone || "");
        }
        setOrders(enrolls);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    try {
      await updateStudentProfile(userId, fullName, phone);
      toast.success("Profile saved to Supabase!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPassword("");
    toast.success("Password updated!");
  }

  return (
    <AppShell role="student" breadcrumb="Profile, Purchases & Settings">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
          Profile, Purchases &amp; Settings
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
          Manage your legal name for certificates, download invoices, and update security settings.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading account settings...
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Profile & Security */}
          <div className="space-y-6 lg:col-span-6">
            <form
              onSubmit={handleSaveProfile}
              className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-5"
            >
              <h2 className="text-[15px] font-semibold text-[#18181B]">Profile Details</h2>
              <div className="flex items-start gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-3 text-[12px] text-[#52524E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#18181B]" />
                Your Full Name prints directly on your verified completion certificates.
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Email</label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="h-10 w-full rounded-xl border border-[#EAE8E3] bg-[#EFECE6] px-3 text-[13px] text-[#6E6D6A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Full Legal Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white"
              >
                <Save className="h-3.5 w-3.5" />
                Save Profile
              </button>
            </form>

            <form
              onSubmit={handlePasswordChange}
              className="space-y-3 rounded-2xl border border-[#EAE8E3] bg-white p-5"
            >
              <h2 className="text-[15px] font-semibold text-[#18181B]">Security &amp; Password</h2>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
              <button
                type="submit"
                className="rounded-xl border border-[#18181B] bg-white px-4 py-2 text-[13px] font-medium text-[#18181B] hover:bg-[#F7F6F3]"
              >
                Update Password
              </button>
            </form>
          </div>

          {/* Purchases & Notification Preferences */}
          <div className="space-y-6 lg:col-span-6">
            <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#18181B]">
                  Purchase History &amp; Invoices
                </h2>
                {orders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#18181B] hover:underline"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Receipt
                  </button>
                )}
              </div>

              {orders.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-[#8C8B87]">No purchases yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#EAE8E3]">
                  {orders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-3 text-[13px]">
                      <div>
                        <p className="font-mono text-[12px] font-medium text-[#18181B]">
                          Order #{o.id.slice(0, 8)}
                        </p>
                        <p className="text-[11.5px] text-[#6E6D6A]">
                          {new Date(o.enrolled_at).toLocaleDateString()} · {o.gateway}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums text-[#18181B]">
                        ${(o.amount_paid_cents / 100).toFixed(2)} · {o.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3 rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <h2 className="text-[15px] font-semibold text-[#18181B]">Notification Preferences</h2>
              <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5 text-[13px]">
                <span>Weekly learning streak reminders</span>
                <input
                  type="checkbox"
                  checked={weeklyReminder}
                  onChange={(e) => setWeeklyReminder(e.target.checked)}
                  className="h-4 w-4 accent-[#18181B]"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3.5 py-2.5 text-[13px]">
                <span>Email me when an instructor replies to my Q&amp;A</span>
                <input
                  type="checkbox"
                  checked={qaAlerts}
                  onChange={(e) => setQaAlerts(e.target.checked)}
                  className="h-4 w-4 accent-[#18181B]"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

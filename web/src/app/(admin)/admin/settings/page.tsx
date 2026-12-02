"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Save, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/lms/AppShell";
import { type DbAcademy, getCurrentUser, getOrCreateDefaultAcademy } from "@/lib/lms-db";
import {
  type AuditLogRecord,
  fetchAuditLogs,
  fetchPlatformSettings,
  fetchStudentsDirectory,
  logAdminAction,
  type PlatformSettingsRecord,
  savePlatformSettings,
  type StudentProfile,
  updateUserRole,
} from "@/lib/admin-db";

export default function AdminPlatformSettingsPage() {
  const [tab, setTab] = useState<"general" | "marketing" | "payments" | "storage" | "emails" | "team" | "security">("general");
  const [academy, setAcademy] = useState<DbAcademy | null>(null);
  const [actorEmail, setActorEmail] = useState("");
  const [settings, setSettings] = useState<PlatformSettingsRecord | null>(null);
  const [team, setTeam] = useState<StudentProfile[]>([]);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getCurrentUser();
      if (!user) return;
      setActorEmail(user.email || "");
      const acad = await getOrCreateDefaultAcademy(
        user.id,
        user.email || "",
        (user.user_metadata?.full_name as string) || undefined
      );
      setAcademy(acad);
      const [s, t, l] = await Promise.all([
        fetchPlatformSettings(acad.id),
        fetchStudentsDirectory().catch(() => []),
        fetchAuditLogs(acad.id).catch(() => []),
      ]);
      setSettings(s);
      setTeam(t);
      setLogs(l);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings || !academy) return;
    setSaving(true);
    try {
      await savePlatformSettings(settings);
      await logAdminAction(academy.id, actorEmail, "Updated Platform Settings", `Section: ${tab}`).catch(
        () => {}
      );
      toast.success("Platform settings saved to Supabase!");
      setLogs(await fetchAuditLogs(academy.id).catch(() => []));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    { id: "general", label: "General & Branding" },
    { id: "marketing", label: "Announcements & SEO" },
    { id: "payments", label: "Payments & GST" },
    { id: "storage", label: "Cloudflare R2" },
    { id: "emails", label: "Email Templates" },
    { id: "team", label: "Roles & Team" },
    { id: "security", label: "Security & Audit Log" },
  ] as const;

  return (
    <AppShell role="instructor" breadcrumb="Platform & System Settings">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
            Platform &amp; System Settings
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
            Configure branding, announcements, payment gateways, Cloudflare R2, emails, roles, and security.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-[12.5px] font-medium transition ${
              tab === t.id
                ? "bg-[#18181B] text-white"
                : "border border-[#EAE8E3] bg-white text-[#6E6D6A] hover:text-[#18181B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading || !settings ? (
        <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading settings...
        </div>
      ) : tab === "team" ? (
        <section className="mt-5 rounded-2xl border border-[#EAE8E3] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#18181B]">Roles &amp; Team Permissions</h2>
          <p className="text-[12px] text-[#6E6D6A]">
            Promote or demote users between Student, Support Staff, Instructor, and Super Admin.
          </p>
          <div className="mt-4 divide-y divide-[#EAE8E3]">
            {team.map((member) => (
              <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-[13.5px] font-semibold text-[#18181B]">
                    {member.full_name || member.email}
                  </p>
                  <p className="text-[12px] text-[#6E6D6A]">{member.email}</p>
                </div>
                <select
                  value={member.role}
                  onChange={async (e) => {
                    const nextRole = e.target.value as StudentProfile["role"];
                    try {
                      await updateUserRole(member.id, nextRole);
                      setTeam((prev) =>
                        prev.map((u) => (u.id === member.id ? { ...u, role: nextRole } : u))
                      );
                      if (academy) {
                        await logAdminAction(
                          academy.id,
                          actorEmail,
                          "Changed User Role",
                          `${member.email} -> ${nextRole}`
                        ).catch(() => {});
                      }
                      toast.success(`Updated role to ${nextRole}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Role update failed");
                    }
                  }}
                  className="h-9 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
                >
                  <option value="student">Student</option>
                  <option value="support">Support Staff</option>
                  <option value="instructor">Instructor</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSave}
          className="mt-5 space-y-5 rounded-2xl border border-[#EAE8E3] bg-white p-6"
        >
          {tab === "general" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Platform Name</label>
                <input
                  type="text"
                  value={settings.platform_name}
                  onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Tagline</label>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Support Email</label>
                <input
                  type="email"
                  value={settings.support_email || ""}
                  onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
                  placeholder="support@yourdomain.com"
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">WhatsApp / Phone Support Link</label>
                <input
                  type="text"
                  value={settings.whatsapp_link || ""}
                  onChange={(e) => setSettings({ ...settings, whatsapp_link: e.target.value })}
                  placeholder="https://wa.me/..."
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
            </div>
          )}

          {tab === "marketing" && (
            <div className="space-y-4">
              <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-4 py-3 text-[13px] font-medium">
                <span>Enable Global Top Announcement Bar</span>
                <input
                  type="checkbox"
                  checked={settings.announcement_enabled}
                  onChange={(e) => setSettings({ ...settings, announcement_enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#18181B]"
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  value={settings.announcement_text || ""}
                  onChange={(e) => setSettings({ ...settings, announcement_text: e.target.value })}
                  placeholder="Announcement text (e.g., Launch sale: 20% off with WELCOME20)"
                  className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
                <input
                  type="text"
                  value={settings.announcement_link || ""}
                  onChange={(e) => setSettings({ ...settings, announcement_link: e.target.value })}
                  placeholder="Announcement link URL"
                  className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
                <input
                  type="text"
                  value={settings.seo_title || ""}
                  onChange={(e) => setSettings({ ...settings, seo_title: e.target.value })}
                  placeholder="Default SEO Meta Title"
                  className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
                <input
                  type="text"
                  value={settings.seo_description || ""}
                  onChange={(e) => setSettings({ ...settings, seo_description: e.target.value })}
                  placeholder="Default SEO Meta Description"
                  className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
                <input
                  type="text"
                  value={settings.ga_id || ""}
                  onChange={(e) => setSettings({ ...settings, ga_id: e.target.value })}
                  placeholder="Google Analytics Measurement ID (G-XXXX)"
                  className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
                <input
                  type="text"
                  value={settings.meta_pixel_id || ""}
                  onChange={(e) => setSettings({ ...settings, meta_pixel_id: e.target.value })}
                  placeholder="Meta Pixel ID"
                  className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
            </div>
          )}

          {tab === "payments" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Stripe / Razorpay Mode
                </label>
                <select
                  value={settings.payment_mode}
                  onChange={(e) =>
                    setSettings({ ...settings, payment_mode: e.target.value as "test" | "live" })
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                >
                  <option value="test">Test / Sandbox Mode</option>
                  <option value="live">Live Production Mode</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Default Currency</label>
                <select
                  value={settings.default_currency}
                  onChange={(e) => setSettings({ ...settings, default_currency: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">Legal Business Name</label>
                <input
                  type="text"
                  value={settings.business_name || ""}
                  onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">GSTIN / Tax ID</label>
                <input
                  type="text"
                  value={settings.gstin || ""}
                  onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Registered Invoice Address
                </label>
                <textarea
                  rows={2}
                  value={settings.business_address || ""}
                  onChange={(e) => setSettings({ ...settings, business_address: e.target.value })}
                  className="w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] p-3 text-[13px]"
                />
              </div>
            </div>
          )}

          {tab === "storage" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Cloudflare R2 Signed URL Expiry (Hours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={settings.r2_url_expiry_hours}
                  onChange={(e) =>
                    setSettings({ ...settings, r2_url_expiry_hours: Number(e.target.value) || 2 })
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#52524E]">
                  Max Video Upload Size (MB)
                </label>
                <input
                  type="number"
                  min="10"
                  max="5000"
                  value={settings.max_upload_mb}
                  onChange={(e) =>
                    setSettings({ ...settings, max_upload_mb: Number(e.target.value) || 500 })
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
                />
              </div>
            </div>
          )}

          {tab === "emails" && (
            <div className="space-y-3">
              {(["welcome", "receipt", "certificate", "inactive"] as const).map((key) => {
                const tpl = settings.email_templates[key];
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] p-3.5 sm:flex-row sm:items-center"
                  >
                    <label className="flex w-44 items-center gap-2 text-[13px] font-medium capitalize">
                      <input
                        type="checkbox"
                        checked={tpl.enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            email_templates: {
                              ...settings.email_templates,
                              [key]: { ...tpl, enabled: e.target.checked },
                            },
                          })
                        }
                        className="accent-[#18181B]"
                      />
                      {key} Email
                    </label>
                    <input
                      type="text"
                      value={tpl.subject}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          email_templates: {
                            ...settings.email_templates,
                            [key]: { ...tpl, subject: e.target.value },
                          },
                        })
                      }
                      className="h-9 flex-1 rounded-lg border border-[#E5E3DC] bg-white px-3 text-[12.5px]"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {tab === "security" && (
            <div className="space-y-4">
              <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-4 py-3 text-[13px] font-medium">
                <span className="inline-flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4" />
                  Maintenance Mode (Shows maintenance screen to students)
                </span>
                <input
                  type="checkbox"
                  checked={settings.maintenance_mode}
                  onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })}
                  className="h-4 w-4 accent-[#18181B]"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-4 py-3 text-[13px] font-medium">
                <span>Single-Device Login Restriction (Prevents password sharing)</span>
                <input
                  type="checkbox"
                  checked={settings.single_device_login}
                  onChange={(e) => setSettings({ ...settings, single_device_login: e.target.checked })}
                  className="h-4 w-4 accent-[#18181B]"
                />
              </label>

              <div className="pt-2">
                <h3 className="text-[14px] font-semibold text-[#18181B]">Admin Audit Log</h3>
                {logs.length === 0 ? (
                  <p className="mt-2 text-[12.5px] text-[#8C8B87]">No audit entries yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-[#EAE8E3] rounded-xl border border-[#EAE8E3]">
                    {logs.map((l) => (
                      <li key={l.id} className="flex items-center justify-between px-3.5 py-2.5 text-[12px]">
                        <span>
                          <strong>{l.action}</strong> — {l.details || ""} ({l.actor_email})
                        </span>
                        <span className="text-[#8C8B87]">
                          {new Date(l.created_at).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-[#EAE8E3] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Settings
            </button>
          </div>
        </form>
      )}
    </AppShell>
  );
}

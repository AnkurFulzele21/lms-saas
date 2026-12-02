"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Download,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Tag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell, KpiCard } from "@/components/lms/AppShell";
import { createClient } from "@/lib/supabase/client";
import type { CourseItem } from "@/lib/lms-data";
import {
  type DbAcademy,
  fetchInstructorCourses,
  getCurrentUser,
  getOrCreateDefaultAcademy,
} from "@/lib/lms-db";
import {
  type BundleRecord,
  type CouponRecord,
  createBundle,
  createCoupon,
  deleteBundle,
  deleteCoupon,
  fetchBundles,
  fetchCoupons,
  logAdminAction,
} from "@/lib/admin-db";

interface OrderRow {
  id: string;
  user_id: string;
  course_id: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount_cents: number;
  discount_cents: number;
  tax_cents: number;
  coupon_code: string | null;
  currency: string;
  status: "pending" | "paid" | "failed" | "refunded";
  payment_method: string;
  created_at: string;
  profiles?: { email: string; full_name: string | null } | null;
  courses?: { title: string } | null;
}

interface SubPlanRow {
  id: string;
  name: string;
  interval: "monthly" | "yearly";
  price_cents: number;
  currency: string;
  razorpay_plan_id: string | null;
  is_active: boolean;
}

interface SubscriptionRow {
  id: string;
  status: "active" | "past_due" | "cancelled";
  current_period_start: string;
  current_period_end: string;
  profiles?: { email: string; full_name: string | null } | null;
  subscription_plans?: { name: string; price_cents: number; interval: string } | null;
}

export default function AdminPaymentsMasterPage() {
  const [tab, setTab] = useState<"orders" | "subscriptions" | "coupons" | "bundles">("orders");
  const [academy, setAcademy] = useState<DbAcademy | null>(null);
  const [actorEmail, setActorEmail] = useState("");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [plans, setPlans] = useState<SubPlanRow[]>([]);
  const [subs, setSubs] = useState<SubscriptionRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [bundles, setBundles] = useState<BundleRecord[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Plan form
  const [planName, setPlanName] = useState("");
  const [planInterval, setPlanInterval] = useState<"monthly" | "yearly">("monthly");
  const [planPrice, setPlanPrice] = useState("999");
  const [planCurrency, setPlanCurrency] = useState("INR");
  const [planRzpId, setPlanRzpId] = useState("");

  // Coupon form
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat">("percent");
  const [discountValue, setDiscountValue] = useState("20");
  const [minOrder, setMinOrder] = useState("0");
  const [maxUses, setMaxUses] = useState("");
  const [onePerStudent, setOnePerStudent] = useState(true);
  const [scope, setScope] = useState<"all" | "specific">("all");
  const [scopeCourseId, setScopeCourseId] = useState("");

  // Bundle form
  const [bundleTitle, setBundleTitle] = useState("");
  const [bundlePrice, setBundlePrice] = useState("199");
  const [selectedBundleCourses, setSelectedBundleCourses] = useState<string[]>([]);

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

      const supabase = createClient();
      const [ordRes, planRes, subRes, cList, bList, courseList] = await Promise.all([
        supabase
          .from("orders")
          .select("*, profiles(email, full_name), courses(title)")
          .eq("academy_id", acad.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("subscription_plans")
          .select("*")
          .eq("academy_id", acad.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("subscriptions")
          .select("*, profiles(email, full_name), subscription_plans(name, price_cents, interval)")
          .eq("academy_id", acad.id)
          .order("created_at", { ascending: false }),
        fetchCoupons(acad.id).catch(() => []),
        fetchBundles(acad.id).catch(() => []),
        fetchInstructorCourses(acad.id).catch(() => []),
      ]);

      setOrders((ordRes.data ?? []) as unknown as OrderRow[]);
      setPlans((planRes.data ?? []) as SubPlanRow[]);
      setSubs((subRes.data ?? []) as unknown as SubscriptionRow[]);
      setCoupons(cList);
      setBundles(bList);
      setCourses(courseList);
      if (courseList[0]) setScopeCourseId(courseList[0].id);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const paidOrders = orders.filter((o) => o.status === "paid");
  const failedCount = orders.filter((o) => o.status === "failed").length;
  const grossRev = paidOrders.reduce((s, o) => s + o.amount_cents, 0) / 100;
  const netRev =
    paidOrders.reduce((s, o) => s + Math.max(0, o.amount_cents - o.discount_cents), 0) / 100;
  const activeMrr =
    subs
      .filter((s) => s.status === "active")
      .reduce((sum, s) => {
        const p = s.subscription_plans?.price_cents || 0;
        return sum + (s.subscription_plans?.interval === "yearly" ? p / 12 : p);
      }, 0) / 100;

  async function handleVerifyOrder(orderId: string) {
    const res = await fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, testModeConfirm: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Verify failed");
      return;
    }
    toast.success("Order verified & course access granted!");
    load();
  }

  async function handleRefundOrder(orderId: string) {
    if (!window.confirm("Issue refund and automatically revoke student course access?")) return;
    const res = await fetch("/api/payments/refund", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Refund failed");
      return;
    }
    if (academy) {
      await logAdminAction(academy.id, actorEmail, "Issued Refund", `Order ${orderId}`).catch(() => {});
    }
    toast.success("Refund processed & course access revoked.");
    load();
  }

  function exportOrdersCsv() {
    const header = "order_id,payment_id,student_email,course,amount,discount,coupon,method,status,date\n";
    const rows = orders
      .map(
        (o) =>
          `"${o.id}","${o.razorpay_payment_id || ""}","${o.profiles?.email || ""}","${
            o.courses?.title || ""
          }",${(o.amount_cents / 100).toFixed(2)},${(o.discount_cents / 100).toFixed(2)},"${
            o.coupon_code || ""
          }","${o.payment_method}","${o.status}","${o.created_at}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gst-orders-statement.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!academy || !planName.trim()) return;
    const supabase = createClient();
    const { error } = await supabase.from("subscription_plans").insert({
      academy_id: academy.id,
      name: planName.trim(),
      interval: planInterval,
      price_cents: Math.round((Number(planPrice) || 0) * 100),
      currency: planCurrency,
      razorpay_plan_id: planRzpId.trim() || null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setPlanName("");
    setPlanRzpId("");
    toast.success("Subscription plan saved!");
    load();
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!academy || !code.trim()) return;
    try {
      await createCoupon({
        academy_id: academy.id,
        code,
        discount_type: discountType,
        discount_value: Number(discountValue) || 10,
        min_order_cents: Math.round((Number(minOrder) || 0) * 100),
        max_uses: maxUses ? Number(maxUses) : null,
        one_per_student: onePerStudent,
        scope,
        course_id: scope === "specific" ? scopeCourseId || null : null,
        expires_at: null,
      });
      setCode("");
      toast.success("Coupon created!");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Coupon failed");
    }
  }

  async function handleCreateBundle(e: React.FormEvent) {
    e.preventDefault();
    if (!academy || !bundleTitle.trim()) return;
    try {
      await createBundle({
        academy_id: academy.id,
        title: bundleTitle.trim(),
        description: `${selectedBundleCourses.length} courses bundled`,
        price_cents: Math.round((Number(bundlePrice) || 0) * 100),
        course_ids: selectedBundleCourses,
      });
      setBundleTitle("");
      setSelectedBundleCourses([]);
      toast.success("Bundle created!");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bundle failed");
    }
  }

  const filteredOrders = orders.filter((o) => {
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    const matchSearch =
      !orderSearch.trim() ||
      (o.profiles?.email || "").toLowerCase().includes(orderSearch.toLowerCase()) ||
      (o.razorpay_payment_id || "").toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.id.toLowerCase().includes(orderSearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <AppShell role="instructor" breadcrumb="Payments, Subscriptions & Coupons">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
            Payments &amp; Revenue
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
            Webhook-driven Razorpay &amp; Stripe order logs, refunds, recurring plans, and coupons.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE8E3] bg-white px-3.5 py-2 text-[12.5px] font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportOrdersCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-[12.5px] font-medium text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export GST CSV
          </button>
        </div>
      </div>

      {/* Top 4 Revenue KPIs */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Gross Revenue"
          value={`$${grossRev.toFixed(0)}`}
          delta={`${paidOrders.length} paid orders`}
          fillRatio={grossRev > 0 ? 0.75 : 0.08}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <KpiCard
          label="Net Revenue"
          value={`$${netRev.toFixed(0)}`}
          delta="After discounts & refunds"
          fillRatio={netRev > 0 ? 0.65 : 0.08}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Subscriptions MRR"
          value={`$${activeMrr.toFixed(0)}`}
          delta={`${subs.filter((s) => s.status === "active").length} active subscribers`}
          fillRatio={activeMrr > 0 ? 0.55 : 0.08}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <KpiCard
          label="Failed Payments"
          value={String(failedCount)}
          delta="Needs follow-up"
          fillRatio={Math.min(1, failedCount / 10)}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </section>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            { id: "orders", label: `Orders & Transactions (${orders.length})` },
            { id: "subscriptions", label: `Subscriptions & Plans (${plans.length})` },
            { id: "coupons", label: `Coupons (${coupons.length})` },
            { id: "bundles", label: `Bundles (${bundles.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-[12.5px] font-medium transition ${
              tab === t.id
                ? "bg-[#18181B] text-white"
                : "border border-[#EAE8E3] bg-white text-[#6E6D6A] hover:text-[#18181B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading payment records...
        </div>
      ) : tab === "orders" ? (
        <section className="mt-5 rounded-2xl border border-[#EAE8E3] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8B87]" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ID, pay_xxx, email..."
                className="h-9 w-full rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] pl-9 pr-3 text-[12.5px]"
              />
            </div>

            <div className="flex gap-1.5">
              {["all", "paid", "pending", "failed", "refunded"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium capitalize ${
                    statusFilter === s ? "bg-[#18181B] text-white" : "bg-[#F5F4F0] text-[#6E6D6A]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#8C8B87]">
              No orders recorded yet. Checkout on `/courses/[slug]` to create live orders.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-b border-[#EAE8E3] text-[#6E6D6A]">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Order / Payment ID</th>
                    <th className="py-2.5 pr-3 font-medium">Student</th>
                    <th className="py-2.5 pr-3 font-medium">Course</th>
                    <th className="py-2.5 pr-3 font-medium">Amount</th>
                    <th className="py-2.5 pr-3 font-medium">Method</th>
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE8E3]">
                  {filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-3 font-mono text-[11.5px]">
                        <p className="text-[#18181B]">{o.id.slice(0, 8)}</p>
                        {o.razorpay_payment_id && (
                          <p className="text-[10.5px] text-[#8C8B87]">{o.razorpay_payment_id}</p>
                        )}
                      </td>
                      <td className="py-3 pr-3">{o.profiles?.email || o.user_id.slice(0, 8)}</td>
                      <td className="py-3 pr-3 font-medium text-[#18181B]">
                        {o.courses?.title || "Course"}
                      </td>
                      <td className="py-3 pr-3 tabular-nums">
                        {o.currency} {(o.amount_cents / 100).toFixed(0)}
                        {o.coupon_code && (
                          <span className="ml-1 rounded bg-[#F5F4F0] px-1.5 py-0.5 text-[10px]">
                            {o.coupon_code}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 uppercase text-[#6E6D6A]">{o.payment_method}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium capitalize ${
                            o.status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : o.status === "failed" || o.status === "refunded"
                                ? "bg-red-100 text-red-700"
                                : "bg-[#F5F4F0] text-[#52524E]"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-1.5">
                          {o.status !== "paid" && (
                            <button
                              type="button"
                              onClick={() => handleVerifyOrder(o.id)}
                              className="rounded-lg bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-white"
                            >
                              Verify / Grant
                            </button>
                          )}
                          {o.status === "paid" && (
                            <button
                              type="button"
                              onClick={() => handleRefundOrder(o.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : tab === "subscriptions" ? (
        <section className="mt-5 grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleCreatePlan}
            className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-5"
          >
            <h2 className="text-[15px] font-semibold text-[#18181B]">Create Recurring Plan</h2>
            <input
              type="text"
              required
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="e.g., Pro Monthly All-Access"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={planInterval}
                onChange={(e) => setPlanInterval(e.target.value as "monthly" | "yearly")}
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[12.5px]"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <select
                value={planCurrency}
                onChange={(e) => setPlanCurrency(e.target.value)}
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[12.5px]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
              <input
                type="number"
                value={planPrice}
                onChange={(e) => setPlanPrice(e.target.value)}
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-[13px]"
              />
            </div>
            <input
              type="text"
              value={planRzpId}
              onChange={(e) => setPlanRzpId(e.target.value)}
              placeholder="Razorpay Plan ID (plan_xxx, optional)"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 font-mono text-[12px]"
            />
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              Save Plan
            </button>
          </form>

          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <h2 className="text-[15px] font-semibold text-[#18181B]">Membership Plans</h2>
              {plans.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#8C8B87]">No recurring plans yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#EAE8E3]">
                  {plans.map((p) => (
                    <li key={p.id} className="flex items-center justify-between py-2.5 text-[13px]">
                      <div>
                        <p className="font-semibold text-[#18181B]">{p.name}</p>
                        <p className="text-[11.5px] text-[#6E6D6A]">
                          {p.currency} {(p.price_cents / 100).toFixed(0)} / {p.interval}
                          {p.razorpay_plan_id ? ` · ${p.razorpay_plan_id}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5">
              <h2 className="text-[15px] font-semibold text-[#18181B]">Active Subscribers</h2>
              {subs.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#8C8B87]">No active subscribers yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#EAE8E3]">
                  {subs.map((s) => (
                    <li key={s.id} className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <div>
                        <p className="font-medium text-[#18181B]">{s.profiles?.email}</p>
                        <p className="text-[11px] text-[#6E6D6A]">
                          {s.subscription_plans?.name} · Renews{" "}
                          {new Date(s.current_period_end).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#F5F4F0] px-2.5 py-0.5 text-[11px] font-medium capitalize">
                        {s.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      ) : tab === "coupons" ? (
        <section className="mt-5 grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCoupon}
            className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <Tag className="h-4 w-4" />
              Create Promo Code
            </h2>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="WELCOME20"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px] uppercase"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "flat")}
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount</option>
              </select>
              <input
                type="number"
                min="1"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min="0"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="Min order"
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
              <input
                type="number"
                min="1"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="Max uses"
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as "all" | "specific")}
                className="h-10 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
              >
                <option value="all">All Courses</option>
                <option value="specific">Specific Course</option>
              </select>
              <label className="flex items-center gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3 text-[12px]">
                <input
                  type="checkbox"
                  checked={onePerStudent}
                  onChange={(e) => setOnePerStudent(e.target.checked)}
                  className="accent-[#18181B]"
                />
                1 use / student
              </label>
            </div>
            {scope === "specific" && courses.length > 0 && (
              <select
                value={scopeCourseId}
                onChange={(e) => setScopeCourseId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[12.5px]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              Save Coupon
            </button>
          </form>

          <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-7">
            <h2 className="text-[15px] font-semibold text-[#18181B]">Active Coupons</h2>
            {coupons.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-[#8C8B87]">No coupons yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EAE8E3]">
                {coupons.map((cp) => (
                  <li key={cp.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-mono text-[14px] font-semibold text-[#18181B]">{cp.code}</p>
                      <p className="text-[12px] text-[#6E6D6A]">
                        {cp.discount_type === "percent"
                          ? `${cp.discount_value}% off`
                          : `$${cp.discount_value} off`}{" "}
                        · Scope: {cp.scope}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCoupon(cp.id);
                        toast.success("Coupon deleted.");
                        load();
                      }}
                      className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A] hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : (
        <section className="mt-5 grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleCreateBundle}
            className="space-y-4 rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <Package className="h-4 w-4" />
              Create Bundle
            </h2>
            <input
              type="text"
              required
              value={bundleTitle}
              onChange={(e) => setBundleTitle(e.target.value)}
              placeholder="Founder Bundle"
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
            <input
              type="number"
              min="0"
              value={bundlePrice}
              onChange={(e) => setBundlePrice(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3 text-[13px]"
            />
            <div className="space-y-1.5">
              {courses.map((c) => {
                const checked = selectedBundleCourses.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#EAE8E3] bg-[#F7F6F3] px-3 py-2 text-[12.5px]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedBundleCourses((prev) =>
                          checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className="accent-[#18181B]"
                    />
                    <span className="truncate">{c.title}</span>
                  </label>
                );
              })}
            </div>
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              Create Bundle
            </button>
          </form>

          <div className="rounded-2xl border border-[#EAE8E3] bg-white p-5 lg:col-span-7">
            <h2 className="text-[15px] font-semibold text-[#18181B]">Course Bundles</h2>
            {bundles.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-[#8C8B87]">No bundles yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EAE8E3]">
                {bundles.map((b) => (
                  <li key={b.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-[14px] font-semibold text-[#18181B]">{b.title}</p>
                      <p className="text-[12px] text-[#6E6D6A]">
                        ${(b.price_cents / 100).toFixed(0)} · {b.course_ids.length} courses
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteBundle(b.id);
                        toast.success("Bundle deleted.");
                        load();
                      }}
                      className="rounded-lg border border-[#EAE8E3] p-1.5 text-[#6E6D6A] hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </AppShell>
  );
}

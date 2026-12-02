"use client";

import { useEffect, useState } from "react";
import { Copy, DollarSign, Link2, Loader2, MousePointerClick, Users } from "lucide-react";
import { toast } from "sonner";
import { AppShell, KpiCard } from "@/components/lms/AppShell";
import { createClient } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/lms-db";

interface AffiliateRow {
  id: string;
  code: string;
  clicks: number;
  conversions: number;
  commission_pct: number;
  total_earned_cents: number;
}

export default function StudentReferralsPage() {
  const [affiliate, setAffiliate] = useState<AffiliateRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!user) return;
        const supabase = createClient();

        const { data: existing } = await supabase
          .from("affiliates")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (existing) {
          setAffiliate(existing as AffiliateRow);
        } else {
          const generatedCode = `REF-${user.id.slice(0, 6).toUpperCase()}`;
          const { data: created } = await supabase
            .from("affiliates")
            .insert({ user_id: user.id, code: generatedCode, commission_pct: 20 })
            .select("*")
            .single();
          if (created) setAffiliate(created as AffiliateRow);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const referralUrl =
    affiliate && typeof window !== "undefined"
      ? `${window.location.origin}/?ref=${affiliate.code}`
      : "";

  return (
    <AppShell role="student" breadcrumb="Referrals & Affiliate Program">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#18181B]">
          Refer Friends &amp; Earn {affiliate?.commission_pct ?? 20}% Commission
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6E6D6A]">
          Share your unique referral link. Every time a builder enrolls, you earn automatic commission.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-[#6E6D6A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your referral link...
        </div>
      ) : affiliate ? (
        <>
          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <KpiCard
              label="Total Link Clicks"
              value={String(affiliate.clicks)}
              delta="Unique visits"
              fillRatio={Math.min(1, affiliate.clicks / 50)}
              icon={<MousePointerClick className="h-4 w-4" />}
            />
            <KpiCard
              label="Paid Conversions"
              value={String(affiliate.conversions)}
              delta={`${affiliate.commission_pct}% commission`}
              fillRatio={Math.min(1, affiliate.conversions / 10)}
              icon={<Users className="h-4 w-4" />}
            />
            <KpiCard
              label="Total Earned"
              value={`$${(affiliate.total_earned_cents / 100).toFixed(2)}`}
              delta="Payout ready"
              fillRatio={affiliate.total_earned_cents > 0 ? 0.6 : 0.05}
              icon={<DollarSign className="h-4 w-4" />}
            />
          </section>

          <section className="mt-6 rounded-2xl border border-[#EAE8E3] bg-white p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#18181B]">
              <Link2 className="h-4 w-4" />
              Your Personal Referral Link
            </h2>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={referralUrl}
                className="h-10 flex-1 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-3.5 font-mono text-[13px]"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(referralUrl);
                  toast.success("Referral link copied!");
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[13px] font-medium text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Link
              </button>
            </div>
          </section>
        </>
      ) : null}
    </AppShell>
  );
}

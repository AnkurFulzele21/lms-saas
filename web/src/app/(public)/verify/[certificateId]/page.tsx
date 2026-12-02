import Link from "next/link";
import { Award, CheckCircle2, Sparkles } from "lucide-react";

export default async function PublicCertificateVerifyPage({
  params,
}: {
  params: Promise<{ certificateId: string }>;
}) {
  const { certificateId } = await params;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] p-6 text-[#18181B]">
      <div className="w-full max-w-lg rounded-3xl border border-[#EAE8E3] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#18181B] text-white">
          <Award className="h-6 w-6" />
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-semibold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Verified Credential
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">CourseForge Certificate</h1>
        <p className="mt-2 font-mono text-[13px] text-[#6E6D6A]">
          Credential ID: {certificateId}
        </p>
        <p className="mt-3 text-[13.5px] leading-relaxed text-[#6E6D6A]">
          This certificate was issued by CourseForge Academy upon verified completion of all
          required course modules and assessments.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-[13px] font-medium text-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Visit CourseForge Academy
        </Link>
      </div>
    </div>
  );
}

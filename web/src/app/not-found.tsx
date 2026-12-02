import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] p-6 text-center text-[#18181B]">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#18181B] text-white">
        <Sparkles className="h-5 w-5" />
      </span>
      <p className="mt-4 text-[12px] font-semibold uppercase tracking-wider text-[#6E6D6A]">404</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-md text-[14px] text-[#6E6D6A]">
        The page or course you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/"
          className="rounded-xl bg-[#18181B] px-5 py-2.5 text-[13px] font-medium text-white"
        >
          Back to Home
        </Link>
        <Link
          href="/dashboard"
          className="rounded-xl border border-[#EAE8E3] bg-white px-5 py-2.5 text-[13px] font-medium text-[#18181B]"
        >
          My Learning
        </Link>
      </div>
    </div>
  );
}

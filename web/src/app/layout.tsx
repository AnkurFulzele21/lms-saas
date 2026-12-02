import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "CourseForge — Multi-Tenant LMS SaaS",
  description:
    "Modern learning management system for SaaS builders, vibe coders, and indie creators.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light" />
      </head>
      <body className="bg-[#F5F4F0] text-[#18181B] font-sans antialiased selection:bg-[#18181B] selection:text-white">
        {children}
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}

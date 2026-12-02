import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const now = new Date();
  const routes = [
    "",
    "/courses",
    "/roadmap",
    "/login",
    "/legal/privacy",
    "/legal/terms",
    "/legal/refund",
    "/legal/contact",
  ];
  return routes.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: path === "" || path === "/courses" ? "daily" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));
}

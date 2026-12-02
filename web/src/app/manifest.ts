import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CourseForge LMS",
    short_name: "CourseForge",
    description: "Learn to build & ship production SaaS products fast.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F5F4F0",
    theme_color: "#18181B",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}

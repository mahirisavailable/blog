import type { MetadataRoute } from "next";
import { DEFAULT_SITE_SETTINGS } from "@/lib/utils/env";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = DEFAULT_SITE_SETTINGS.siteUrl.replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/admin"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";
import { SITE } from "@/lib/brand";

/** Every page may be read. The project's own pages already ask search engines to leave them out. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE}/sitemap.xml`, host: SITE };
}

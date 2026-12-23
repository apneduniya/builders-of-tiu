import type { MetadataRoute } from "next";
import { people, snapshot } from "@/lib/data";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/** The boards, the feed, the rules and every profile. Single activity events are too thin to list. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = snapshot().generatedAt;
  return [
    ...["/", "/leetcode/", "/activity/"].map((p) => ({
      url: SITE + p,
      lastModified,
    })),
    { url: `${SITE}/method/` },
    ...people().map((p) => ({ url: `${SITE}/u/${p.id}/`, lastModified })),
  ];
}

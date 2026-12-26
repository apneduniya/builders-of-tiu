import type { MetadataRoute } from "next";
import { people, snapshot } from "@/lib/data";
import { inSearch } from "@/lib/in-search";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/** The boards, the feed, the names, the rules and every profile search should list (lib/in-search.ts). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = (await snapshot()).generatedAt;
  return [
    ...[
      "/",
      "/leetcode/",
      "/activity/",
      "/students/",
      "/hackathons/",
      "/coding-at-tiu/",
    ].map((p) => ({
      url: SITE + p,
      lastModified,
    })),
    { url: `${SITE}/method/` },
    ...(await people())
      .filter(inSearch)
      .map((p) => ({ url: `${SITE}/u/${p.id}/`, lastModified })),
  ];
}

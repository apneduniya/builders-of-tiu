import type { MetadataRoute } from "next";
import { ENTRIES } from "@/lib/changelog";
import { people, snapshot } from "@/lib/data";
import { hackathons } from "@/lib/hackathons";
import { inSearch } from "@/lib/in-search";
import { projectsWithPages } from "@/lib/projects";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/**
 * The boards, the feed, the names, the rules, every hackathon ahead, the projects with a page and every profile search should list (lib/in-search.ts).
 * A date only where it is true: these pages change with each release. Nobody keeps when a profile last did, and search engines
 * stop reading the dates of a site that gives every page today's.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = (await snapshot()).generatedAt;
  return [
    ...[
      "/",
      "/leetcode/",
      "/activity/",
      "/students/",
      "/hackathons/",
      "/projects/",
      "/coding-at-tiu/",
    ].map((p) => ({
      url: SITE + p,
      lastModified,
    })),
    { url: `${SITE}/method/` },
    { url: `${SITE}/changelog/` },
    ...ENTRIES.map((e) => ({ url: `${SITE}${e.path}/` })),
    ...(await hackathons()).events.map((e) => ({
      url: `${SITE}/hackathons/${e.slug}/`,
    })),
    ...(await projectsWithPages()).map(({ page }) => ({
      url: `${SITE}${page}/`,
    })),
    ...(await people())
      .filter(inSearch)
      .map((p) => ({ url: `${SITE}/u/${p.id}/` })),
  ];
}

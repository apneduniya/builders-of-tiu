import { LEVEL_NAME } from "./levels";
import type { Level } from "./types";

type Standing = { rank: number | null; level: Level } | null;

/** The README badge's line. A rank only where anyone would be glad to show it; otherwise the level, which is earned. */
export function badgeLine(p: {
  gh: Standing;
  lc: Standing;
  elsewhere?: boolean;
}): string {
  const b = p.gh ?? p.lc;
  const where = p.gh ? "GitHub" : "LeetCode";
  if (!b || b.level === "newcomer") return "Building in public";
  return b.rank && b.rank <= 50 && !p.elsewhere
    ? `#${b.rank} at TIU on ${where}`
    : `${b.level === "starting" ? "Building" : LEVEL_NAME[b.level]} on ${where}`;
}

/** What goes in the README. HTML, because Markdown can't set a size and the picture is drawn at twice its own. */
export const badgeSnippet = (
  site: string,
  id: string,
  line: string,
  elsewhere = false,
) =>
  `<a href="${site}/u/${id}/?utm_source=readme"><img src="${site}/u/${id}/badge.png" alt="${line}. Builders of TIU${elsewhere ? "" : ", Techno India University"}" width="260"></a>`;

/** The same for a project, for its own README: its name, and the way to its page. */
export const projectBadgeSnippet = (
  site: string,
  page: `/u/${string}`,
  title: string,
) =>
  `<a href="${site}${page}/?utm_source=readme"><img src="${site}${page}/badge.png" alt="${title
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")} on Builders of TIU" width="260"></a>`;

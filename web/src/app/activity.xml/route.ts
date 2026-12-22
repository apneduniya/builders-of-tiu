import { sentence } from "@/features/activity/feed-row";
import { BASE } from "@/lib/base";
import { snapshot } from "@/lib/data";
import { feedItems } from "@/lib/feed";

// RSS for the activity feed (spec: docs/specs/recent-activity.md, phase 3), so club bots or a Discord channel can
// repost it. A static file written at build, like the search index; each item links to the event's own page.
export const dynamic = "force-static";

const SITE =
  (process.env.SITE_URL ?? "https://buildersof.tech").replace(/\/$/, "") + BASE;

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function GET() {
  const items = feedItems()
    .map((e) => {
      const link = `${SITE}/u/${e.person}/e/${e.id}/`;
      const body = e.kind === "pr" ? null : e.text;
      return `    <item>
      <title>${esc(sentence(e, false))}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(e.at).toUTCString()}</pubDate>${body ? `\n      <description>${esc(body)}</description>` : ""}
    </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>What TIU is building</title>
    <link>${SITE}/activity/</link>
    <atom:link href="${SITE}/activity.xml" rel="self" type="application/rss+xml" />
    <description>Merged pull requests, new projects, live launches, level ups and milestones from Techno India University students, from the daily update.</description>
    <language>en-in</language>
    <lastBuildDate>${new Date(snapshot().generatedAt).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}

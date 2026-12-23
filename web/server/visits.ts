// Visit counts (THREAT-MODEL.md 3e): totals per page and day, with no IP, cookie or account stored.

/** The day in India, where the visitors are. */
export const istDay = (now = Date.now()) =>
  new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** Crawlers, link previews (WhatsApp, LinkedIn) and scripts aren't visitors. */
export const isBot = (ua: string | null) =>
  !ua ||
  /bot\b|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|headless|lighthouse|curl|wget|python|node-fetch|axios/i.test(
    ua,
  );

/** The profile a path belongs to, or null for every other page. */
export function profileId(path: string): string | null {
  const id = path.match(/^\/u\/([^/]+)\/?$/)?.[1];
  if (!id) return null;
  try {
    return decodeURIComponent(id);
  } catch {
    return null;
  }
}

/** Counts one view, and one visitor the first time `who` opens that page that day. */
export async function countVisit(
  db: D1Database,
  day: string,
  page: string,
  who: string,
): Promise<void> {
  const seen = await db
    .prepare(
      "INSERT INTO visit_seen (day, page, who) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING RETURNING 1 AS first",
    )
    .bind(day, page, who)
    .first();
  await db
    .prepare(
      "INSERT INTO visits (day, page, views, visitors) VALUES (?1, ?2, 1, ?3) ON CONFLICT(day, page) DO UPDATE SET views = views + 1, visitors = visitors + ?3",
    )
    .bind(day, page, seen ? 1 : 0)
    .run();
}

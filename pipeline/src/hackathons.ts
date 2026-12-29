// Upcoming in-person hackathons in West Bengal, for /hackathons. Organisers list them on Devfolio and Unstop, whose own
// search answers with dates, deadlines and venues, so nothing here is typed by hand. Asked once a day.
// Writes data/public/hackathons.json. If Devfolio doesn't answer, yesterday's file stays and the site drops past dates; if
// only Unstop doesn't, its rows from yesterday do. Hackathons that are over stay in the file for a while, for their own page.
// usage: bun src/hackathons.ts
import { z } from "zod";
import { paths, readJson, writeJson } from "./lib/paths";

export type Hackathon = {
  slug: string;
  name: string;
  /** ISO times; null when the organiser hasn't said when it is, never a guess */
  starts: string | null;
  ends: string | null;
  /** only the days are known, not the hours */
  allDay?: true;
  applyBy: string | null;
  venue: string | null;
  /** the whole address, when there is more to it than the venue and city */
  address?: string | null;
  city: string;
  team: [min: number, max: number] | null;
  /** in Sector V, Salt Lake, where TIU is */
  nearby: boolean;
  /** ideas are picked online first, the hackathon itself is in person */
  firstOnline?: true;
  /** where it is listed; missing (Devfolio) in files made before 28 Dec 2026 */
  source?: "Devfolio" | "Unstop";
  url?: string;
};
export type Hackathons = { schema: 1; checkedAt: string; events: Hackathon[] };

const Hit = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().trim().min(1).max(80),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
  is_online: z.literal(false),
  private: z.literal(false).nullish(),
  status: z.literal("publish"),
  state: z.string(),
  city: z.string().nullish(),
  location: z.string().nullish(),
  team_min: z.number().int().positive().nullish(),
  team_size: z.number().int().positive().nullish(),
  hackathon_setting: z.object({ reg_ends_at: z.string().datetime({ offset: true }).nullish() }).nullish(),
});

/** Google calls Salt Lake by its official name; nobody in Kolkata does. */
const local = (city: string) => (/^bidhan ?nagar$/i.test(city) ? "Salt Lake" : city);
const inSectorV = (address: string) => /\bsector[ -]?(v|5)\b/i.test(address);
/** Over: it has ended, or nobody said when it is and applications have closed. */
export const isOver = (h: Hackathon, now: number) => Date.parse(h.ends ?? h.applyBy ?? "") < now;
const inOrder = (hs: Iterable<Hackathon>) =>
  // those without a date come last, by deadline
  [...hs].sort((a, b) => Number(!a.starts) - Number(!b.starts) || Date.parse(a.starts ?? a.applyBy ?? "") - Date.parse(b.starts ?? b.applyBy ?? "") || a.slug.localeCompare(b.slug));

/** Devfolio's search hits to the list we show: published, in person, in West Bengal, not over, soonest first. */
export function pick(hits: unknown[], now: number): Hackathon[] {
  const bySlug = new Map<string, Hackathon>();
  for (const hit of hits) {
    const h = Hit.safeParse(hit).data;
    if (!h || h.state !== "West Bengal" || Date.parse(h.ends_at) < now) continue;
    const parts = (h.location ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const first = parts[0] ?? null;
    const official = h.city?.trim() || "West Bengal";
    const venue = first && first !== official && first !== "Kolkata" ? first : null;
    bySlug.set(h.slug, {
      slug: h.slug,
      name: h.name,
      starts: h.starts_at,
      ends: h.ends_at,
      applyBy: h.hackathon_setting?.reg_ends_at ?? null,
      venue,
      address: venue && h.location ? h.location.trim() : null,
      city: local(official),
      team: h.team_min && h.team_size && h.team_min <= h.team_size ? [h.team_min, h.team_size] : null,
      nearby: inSectorV(h.location ?? ""),
      source: "Devfolio",
      url: `https://${h.slug}.devfolio.co/`,
    });
  }
  return inOrder(bySlug.values());
}

const UnstopHit = z.object({
  title: z.string().trim().min(1).max(80),
  details: z.string().nullish(),
  seo_url: z.string().regex(/^https:\/\/unstop\.com\/hackathons\/[a-z0-9-]+$/),
  region: z.enum(["offline", "hybrid"]),
  visibility: z.literal("public"),
  status: z.literal("LIVE"),
  address_with_country_logo: z.object({ address: z.string().nullish(), city: z.string().nullish(), state: z.literal("West Bengal") }),
  regnRequirements: z.object({ min_team_size: z.number().int().positive().nullish(), max_team_size: z.number().int().positive().nullish(), end_regn_dt: z.string().datetime({ offset: true }) }),
});
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/**
 * The days an organiser wrote as "Event Dates: 30th–31st January 2027". Unstop has no field for them: its own start and end are
 * the registration's, and a fest's are often left at their defaults. Written any other way, we don't know.
 */
export function eventDays(details: string): [starts: string, ends: string] | null {
  const text = details.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&(ndash|mdash|#8211|#8212);/g, "-").replace(/&amp;/g, "&").replace(/\s+/g, " ");
  const m = text.match(/\b(?:event|hackathon) dates? ?: ?(\d{1,2})(?:st|nd|rd|th)?(?: ?(?:-|–|—|to|&|and) ?(\d{1,2})(?:st|nd|rd|th)?)? ([a-z]+),? (20\d\d)\b/i);
  if (!m) return null;
  const month = MONTHS.indexOf(m[3]!.toLowerCase()) + 1;
  const [from, to] = [Number(m[1]), Number(m[2] ?? m[1])];
  if (!month || from < 1 || to < from || to > new Date(Date.UTC(Number(m[4]), month, 0)).getUTCDate()) return null;
  const day = (d: number) => `${m[4]}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return [`${day(from)}T00:00:00+05:30`, `${day(to)}T23:59:00+05:30`];
}

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Unstop's hits, by the same rule. It files coding contests under hackathons too, so the listing has to call itself one. */
export function pickUnstop(hits: unknown[], now: number): Hackathon[] {
  const bySlug = new Map<string, Hackathon>();
  for (const hit of hits) {
    const h = UnstopHit.safeParse(hit).data;
    if (!h || !/hackathon/i.test(`${h.title} ${h.details}`)) continue;
    const slug = slugOf(h.title);
    const { address, city } = h.address_with_country_logo;
    const parts = (address ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const days = eventDays(h.details ?? "");
    const { min_team_size: min, max_team_size: max, end_regn_dt } = h.regnRequirements;
    const one: Hackathon = {
      slug,
      name: h.title,
      starts: days?.[0] ?? null,
      ends: days?.[1] ?? null,
      ...(days ? { allDay: true as const } : {}),
      applyBy: end_regn_dt,
      // "GLUG" alone says nothing: a club or a short code keeps the place after it
      venue: parts[0] && parts[0] !== city ? (/^[A-Z]{2,5}$/.test(parts[0]) && parts[1] && parts[1] !== city ? `${parts[0]}, ${parts[1]}` : parts[0]) : null,
      address: parts.length > 1 ? parts.filter((p, i) => parts.indexOf(p) === i).join(", ") : null,
      city: local(city?.trim() || "West Bengal"),
      team: min && max && min <= max ? [min, max] : null,
      nearby: inSectorV(address ?? ""),
      ...(h.region === "hybrid" ? { firstOnline: true as const } : {}),
      source: "Unstop",
      url: h.seo_url,
    };
    if (slug && !isOver(one, now)) bySlug.set(slug, one);
  }
  return inOrder(bySlug.values());
}

const DAY = 86_400_000;
/** "REFRACT 1.0 Hackathon" on one site is "Refract 1.0" on the other. */
const same = (h: Hackathon) => slugOf(h.name.replace(/\bhackathon\b/gi, ""));

/** Unstop's open list leaves a hackathon out once applications close, though it is still ahead. One that goes before that was called off. */
const closedOnUnstop = (h: Hackathon, now: number) => h.source === "Unstop" && !!h.starts && !isOver(h, now) && Date.parse(h.applyBy ?? "") < now;

/** One list: Devfolio's row where both have a hackathon, those we know of that no longer take applications, and those that ended
 *  in the last half year. */
export function together(devfolio: Hackathon[], unstop: Hackathon[], before: Hackathon[], now: number): Hackathon[] {
  const names = new Set(devfolio.map(same));
  const slugs = new Set(devfolio.map((h) => h.slug));
  const open = [...devfolio, ...unstop.filter((h) => !names.has(same(h)) && !slugs.has(h.slug))];
  const have = new Set(open.map((h) => h.slug));
  const past = before.filter((h) => !have.has(h.slug) && isOver(h, now) && now - Date.parse(h.ends ?? h.applyBy ?? "") < 180 * DAY);
  const closed = before.filter((h) => !have.has(h.slug) && !names.has(same(h)) && closedOnUnstop(h, now));
  return inOrder([...open, ...closed, ...past]);
}

async function search(type: "application_open" | "upcoming"): Promise<unknown[]> {
  const res = await fetch("https://api.devfolio.co/api/search/hackathons", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "BuildersOfTIU (+https://buildersof.tech)" },
    body: JSON.stringify({ type, from: 0, size: 100 }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Devfolio answered ${res.status}`);
  const { hits } = z.object({ hits: z.object({ hits: z.array(z.object({ _source: z.unknown() })) }) }).parse(await res.json());
  return hits.hits.map((h) => h._source);
}

/** Every open hackathon on Unstop: its search can't be asked for one state. Its robots.txt allows /api/public. */
async function searchUnstop(): Promise<unknown[]> {
  const Page = z.object({ data: z.object({ last_page: z.number().int(), data: z.array(z.unknown()) }) });
  const all: unknown[] = [];
  for (let page = 1, last = 1; page <= Math.min(last, 20); page++) {
    if (page > 1) await Bun.sleep(1_000);
    const res = await fetch(`https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&oppstatus=open&per_page=50&page=${page}`, {
      headers: { "User-Agent": "BuildersOfTIU (+https://buildersof.tech)" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Unstop answered ${res.status}`);
    const { data } = Page.parse(await res.json());
    last = data.last_page;
    all.push(...data.data);
  }
  if (!all.length) throw new Error("Unstop returned no hackathons");
  return all;
}

if (import.meta.main) {
  const now = Date.now();
  const hits = [...(await search("application_open")), ...(await search("upcoming"))];
  // Devfolio always has something open somewhere in India: nothing at all means its answer changed shape
  if (!hits.length) throw new Error("Devfolio returned no hackathons");
  const before = (await readJson<Hackathons | null>(paths.hackathons, null))?.events ?? [];
  const unstop = await searchUnstop().then(
    (all) => pickUnstop(all, now),
    (e) => {
      console.error(`hackathons: ${(e as Error).message}; keeping yesterday's from Unstop`);
      return before.filter((h) => h.source === "Unstop" && !isOver(h, now));
    },
  );
  const out: Hackathons = { schema: 1, checkedAt: new Date(now).toISOString(), events: together(pick(hits, now), unstop, before, now) };
  await writeJson(paths.hackathons, out);
  const ahead = out.events.filter((h) => !isOver(h, now));
  console.log(`hackathons: ${ahead.length} ahead in West Bengal (${ahead.filter((h) => h.source === "Unstop").length} only on Unstop), ${out.events.length - ahead.length} over`);
}

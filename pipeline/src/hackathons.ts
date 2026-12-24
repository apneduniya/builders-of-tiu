// Upcoming in-person hackathons in West Bengal, for /hackathons. Organisers list them on Devfolio, whose own search
// answers with dates, deadlines and venues, so nothing here is typed by hand. Asked at every sync, two requests.
// Writes data/public/hackathons.json; if Devfolio doesn't answer, yesterday's file stays and the site drops past dates.
// usage: bun src/hackathons.ts
import { z } from "zod";
import { paths, writeJson } from "./lib/paths";

export type Hackathon = {
  slug: string;
  name: string;
  /** ISO times */
  starts: string;
  ends: string;
  applyBy: string | null;
  venue: string | null;
  city: string;
  team: [min: number, max: number] | null;
  /** in Sector V, Salt Lake, where TIU is */
  nearby: boolean;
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

/** Devfolio's search hits to the list we show: published, in person, in West Bengal, not over, soonest first. */
export function pick(hits: unknown[], now: number): Hackathon[] {
  const bySlug = new Map<string, Hackathon>();
  for (const hit of hits) {
    const h = Hit.safeParse(hit).data;
    if (!h || h.state !== "West Bengal" || Date.parse(h.ends_at) < now) continue;
    const parts = (h.location ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const first = parts[0] ?? null;
    const official = h.city?.trim() || "West Bengal";
    // Google calls Salt Lake by its official name; nobody in Kolkata does
    const city = official === "Bidhannagar" ? "Salt Lake" : official;
    bySlug.set(h.slug, {
      slug: h.slug,
      name: h.name,
      starts: h.starts_at,
      ends: h.ends_at,
      applyBy: h.hackathon_setting?.reg_ends_at ?? null,
      venue: first && first !== official && first !== "Kolkata" ? first : null,
      city,
      team: h.team_min && h.team_size && h.team_min <= h.team_size ? [h.team_min, h.team_size] : null,
      nearby: /\bsector[ -]?(v|5)\b/i.test(h.location ?? ""),
    });
  }
  return [...bySlug.values()].sort((a, b) => a.starts.localeCompare(b.starts) || a.slug.localeCompare(b.slug));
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

if (import.meta.main) {
  const now = Date.now();
  const hits = [...(await search("application_open")), ...(await search("upcoming"))];
  // Devfolio always has something open somewhere in India: nothing at all means its answer changed shape
  if (!hits.length) throw new Error("Devfolio returned no hackathons");
  const out: Hackathons = { schema: 1, checkedAt: new Date(now).toISOString(), events: pick(hits, now) };
  await writeJson(paths.hackathons, out);
  console.log(`hackathons: ${out.events.length} in West Bengal, of ${hits.length} on Devfolio`);
}

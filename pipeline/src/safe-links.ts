// Google flagged the whole site as deceptive in its first week, while profiles linked to students' sites that Google warns
// about and showed pictures of brand look-alikes. So every outside link is checked with Google Safe Browsing before a
// release, and what is flagged stays off the site until Google clears it. Scores and the pipeline's own files don't change.
// Needs SAFE_BROWSING_API_KEY. Writes data/cache/unsafe-links.json; web/scripts/release.ts leaves out what it lists.
// usage: bun src/safe-links.ts
import YAML from "yaml";
import type { Feed } from "./feed";
import { paths, readJson, writeJson } from "./lib/paths";
import type { Project } from "./projects";
import type { Snapshot } from "./schema";
import { type Entry, isOff } from "./submitted";

export type Unsafe = {
  /** flagged by Google, as we link to them */
  urls: string[];
  /** left out by hand: data/private/unsafe-links.yaml, a list of host names */
  hosts: string[];
};
type Known = Unsafe & { asked: Record<string, number> };
type Data = { added?: Entry[]; snapshot: Snapshot; feed: Pick<Feed, "events" | "archive">; projects: Record<string, Project> };

const AGAIN = 30 * 60_000;
/** The most Safe Browsing takes in one question. */
const MOST = 500;
/** Practice copies of known brands: on our own address their screenshots look like phishing pages. */
const BRAND = /clone|netflix|spotify|amazon|flipkart|paypal|paytm|phonepe|instagram|facebook|whatsapp|metamask|binance|coinbase|hotstar/i;

/** Every outside address the site would link to. */
export function linksOf({ snapshot, feed, projects, added = [] }: Data): string[] {
  const all = [
    ...snapshot.people.flatMap((p) => [p.website, ...(p.gh?.repos.map((r) => r.homepage) ?? [])]),
    ...Object.values(projects).flatMap((p) => [p.live, p.demo]),
    ...added.flatMap((e) => (isOff(e) ? [] : [e.live])),
    ...[...feed.events, ...(feed.archive ?? [])].map((e) => e.live),
  ];
  return [...new Set(all.filter((u): u is string => !!u && /^https?:\/\//i.test(u)))];
}

/** Which of these Google warns people about. Throws when it can't be asked. */
export async function flagged(urls: string[], key: string, ask: typeof fetch = fetch): Promise<string[]> {
  const bad = new Set<string>();
  for (let i = 0; i < urls.length; i += MOST) {
    const res = await ask("https://safebrowsing.googleapis.com/v4/threatMatches:find", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({
        client: { clientId: "builders-of-tiu", clientVersion: "1" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: urls.slice(i, i + MOST).map((url) => ({ url })),
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Safe Browsing: ${res.status}`);
    const { matches = [] } = (await res.json()) as { matches?: { threat: { url: string } }[] };
    for (const m of matches) bad.add(m.threat.url);
  }
  return urls.filter((u) => bad.has(u));
}

export function isUnsafe(unsafe: Unsafe) {
  const urls = new Set(unsafe.urls);
  const hosts = new Set(unsafe.hosts.map((h) => h.toLowerCase()));
  return (url: string | null | undefined): boolean => !!url && (urls.has(url) || (URL.canParse(url) && hosts.has(new URL(url).hostname)));
}

/** The same data without the flagged links, the pictures of those sites, or screenshots of brand copies. */
export function withoutUnsafe<T extends Data>(data: T, unsafe: Unsafe): T {
  const bad = isUnsafe(unsafe);
  const ok = <U extends string | null>(u: U) => (bad(u) ? null : u);
  const event = (e: Feed["events"][number]) => (bad(e.live) ? { ...e, kind: "started" as const, live: null, icon: null } : e);
  const project = (key: string, p: Project): Project => {
    const copy = BRAND.test(`${key.split("/")[1]} ${p.live ?? ""}`);
    const hide = (p.shotOf === "site" && (copy || bad(p.live))) || (p.shotOf === "video" && bad(p.demo));
    return { ...p, live: ok(p.live), demo: ok(p.demo), ...(hide ? { shot: null, shotOf: null } : {}) };
  };
  return {
    ...data,
    snapshot: {
      ...data.snapshot,
      people: data.snapshot.people.map((p) => ({ ...p, website: ok(p.website), gh: p.gh && { ...p.gh, repos: p.gh.repos.map((r) => ({ ...r, homepage: ok(r.homepage) })) } })),
    },
    feed: { ...data.feed, events: data.feed.events.map(event), ...(data.feed.archive ? { archive: data.feed.archive.map(event) } : {}) },
    projects: Object.fromEntries(Object.entries(data.projects).map(([k, p]) => [k, project(k, p)])),
  };
}

/** Asks about links it hasn't asked about for half an hour, and keeps what it knew about the rest. */
export async function check(links: string[], was: Known, now: number, ask: (urls: string[]) => Promise<string[]>): Promise<Pick<Known, "urls" | "asked">> {
  const due = links.filter((u) => now - (was.asked[u] ?? 0) >= AGAIN);
  const bad = new Set(await ask(due));
  const fresh = new Set(due);
  const before = new Set(was.urls);
  return {
    urls: links.filter((u) => (fresh.has(u) ? bad.has(u) : before.has(u))),
    asked: Object.fromEntries(links.map((u) => [u, fresh.has(u) ? now : was.asked[u]!])),
  };
}

export async function handList(): Promise<string[]> {
  const f = Bun.file(paths.unsafeByHand);
  return (await f.exists()) ? ((YAML.parse(await f.text()) as string[] | null) ?? []) : [];
}

if (import.meta.main) {
  const was: Known = { urls: [], hosts: [], asked: {}, ...(await readJson<Partial<Known>>(paths.unsafe, {})) };
  const hosts = await handList();
  // the hand-kept list counts even when Google can't be asked
  await writeJson(paths.unsafe, { ...was, hosts });
  const key = process.env.SAFE_BROWSING_API_KEY;
  if (!key) throw new Error("SAFE_BROWSING_API_KEY is not set: links not checked");
  const links = linksOf({
    snapshot: await readJson<Snapshot>(paths.snapshot, { people: [] } as unknown as Snapshot),
    feed: await readJson<Data["feed"]>(paths.activity, { events: [] }),
    projects: await readJson<Data["projects"]>(paths.projects, {}),
    added: await readJson<Entry[]>(paths.submitted, []),
  });
  const now = await check(links, was, Date.now(), (urls) => flagged(urls, key));
  await writeJson(paths.unsafe, { ...now, hosts });
  console.log(`links: ${links.length} known, ${now.urls.length} flagged by Google, ${hosts.length} sites left out by hand`);
}

// Joining is instant. Someone who connects GitHub and isn't on the board yet shouldn't wait for a sync, a build or
// whatever else is running, so this service does their part on its own, away from all of it:
//
//   1. sees that they joined within seconds (it asks the site's database every 5 s)
//   2. asks GitHub about that one person and ranks them with the same code as the board (build.ts)
//   3. writes the result to the database, where the site picks it up (/api/me for them, /api/new for everyone), and tells Adarsh
//   4. starts a publish, which gives them their full page, and starts it again until they are really there
//
// It never takes the publish lock and never writes a file a sync writes. The user systemd service tiu-leaderboard-instant.
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import YAML from "yaml";
import { type AvatarSource, isIdenticon } from "./avatars";
import { buildSnapshot, readClaims } from "./build";
import { applyClaims, type ClaimRow, type ClaimsFile, type JoinRow } from "./claims";
import { fetchGitHub, joinedFile, type PersonRaw } from "./fetch";
import { paths, readJson, writeJson } from "./lib/paths";
import type { Manual } from "./manual";
import type { Person, Snapshot } from "./schema";
import { NotFound } from "./sources/github";

const DB = "2df9536a-d837-4447-b959-6b1a0e245cfe"; // web/wrangler.toml
const SITE = "https://buildersof.tech";
const LOOK_MS = 5_000;
const PUBLISH_MS = 30_000;
/** A publish that didn't bring them is started again, but not more often than this. */
const AGAIN_MS = 10 * 60_000;
const log = (s: string) => console.log(`${new Date().toISOString()} ${s}`);

/** What the site shows of someone until it is published with them in it. Public facts only, the same as the board's. */
export type Instant = {
  name: string;
  /** a small data: picture; their real one is published with the site */
  photo: string | null;
  rank: number | null;
  of: number;
  bq: number;
  level: string;
  score: number;
  why: string;
  linkedin: string | null;
  website: string | null;
  year: string | null;
  dept: string | null;
  /** the last 35 days, for the board row's week */
  activity: number[];
  projects: number;
  prs: number;
  parts: { key: string; label: string; points: number; max: number }[];
};

export function instantOf(p: Person, of: number, photo: string | null): Instant | null {
  if (!p.gh) return null;
  const { rank, bq, level, score, whyRow, stats, parts } = p.gh;
  return {
    name: p.name, photo, rank, of, bq, level, score, why: whyRow, linkedin: p.linkedin, website: p.website, year: p.year, dept: p.dept, activity: stats.daily, projects: stats.projects, prs: stats.outsidePRs,
    parts: parts.map(({ key, label, points, max }) => ({ key, label, points, max })),
  };
}

/** People to bring to the site, by GitHub id: when their publish was last started. */
const unpublished = new Map<string, number>();

/** Ranks one new person among everyone, exactly as the next publish will. Null when they may not be listed. */
export function place(raw: PersonRaw, claim: ClaimRow, join: JoinRow, now: { people: PersonRaw[]; claims: ClaimsFile | null; manual: Manual; suppress: string[] }) {
  const id = raw.github!.user.id;
  // others who are as new are placed by the site itself (web/src/lib/new-people.ts), so they don't count here
  const others = now.people.filter((p) => p.github?.user.id !== id && p.key !== raw.key && !unpublished.has(p.github?.user.id ?? ""));
  const people = [...others, raw];
  const file: ClaimsFile = {
    exportedAt: now.claims?.exportedAt ?? "",
    claims: [...(now.claims?.claims ?? []).filter((c) => c.github_id !== id), claim],
    joins: [...(now.claims?.joins ?? []).filter((j) => j.github_id !== id), join],
  };
  const loginOf = new Map(people.filter((p) => p.github).map((p) => [p.github!.user.id, p.key]));
  const a = applyClaims(file, now.manual, now.suppress, loginOf);
  const { snapshot, avatarSources } = buildSnapshot(people, a.manual, a.suppress, Date.now(), [], new Set(), a.claimed);
  const person = snapshot.people.find((p) => p.ghId === id);
  return person ? { person, of: snapshot.board.counts.rankedGithub, photo: avatarSources.find((s) => s.id === person.id) } : null;
}

const readYaml = async <T>(file: string, fallback: T): Promise<T> => {
  const f = Bun.file(file);
  return (await f.exists()) ? ((YAML.parse(await f.text()) as T | null) ?? fallback) : fallback;
};

async function photoOf(source: AvatarSource | undefined): Promise<string | null> {
  const url = source?.urls.find((u) => u.startsWith("https://avatars.githubusercontent.com/"));
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const buf = Buffer.from(await res.arrayBuffer());
    if (!res.ok || (await isIdenticon(buf))) return null; // the site draws its own face for them
    return `data:image/webp;base64,${(await sharp(buf).resize(192, 192, { fit: "cover" }).webp({ quality: 78 }).toBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

let account: string | null = null;
async function cf<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { success: boolean; result: T; errors?: { message: string }[] } | null;
  if (!body?.success) throw new Error(`cloudflare ${res.status}: ${body?.errors?.map((e) => e.message).join("; ") ?? "no answer"}`);
  return body.result;
}
async function sql<T>(query: string, ...params: (string | null)[]): Promise<T[]> {
  account ??= process.env.CLOUDFLARE_ACCOUNT_ID ?? (await cf<{ id: string }[]>("/accounts"))[0]!.id;
  const [r] = await cf<{ results: T[] }[]>(`/accounts/${account}/d1/database/${DB}/query`, { method: "POST", body: JSON.stringify({ sql: query, params }) });
  return r?.results ?? [];
}
const run = (...cmd: string[]) => Bun.spawn(cmd, { stdout: "ignore", stderr: "ignore" }).exited.catch(() => 1);
const save = (id: string, data: Instant | null) =>
  // only while the claim stands: someone who unclaimed meanwhile leaves nothing behind
  sql("INSERT INTO instant (github_id, at, data) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM claims WHERE github_id = ?1) ON CONFLICT (github_id) DO UPDATE SET at = ?2, data = ?3", id, new Date().toISOString(), data && JSON.stringify(data));

type Waiting = ClaimRow & { college: string | null; created_at: string };
/** Joined, and nothing worked out for them yet. */
const waiting = () =>
  sql<Waiting>(
    `SELECT c.github_id, c.person_id, c.login, c.class_of, c.dept, c.linkedin, c.leetcode, c.leetcode_verified_at, c.hidden, c.claimed_at, c.app_installation_id, j.college, j.created_at
     FROM claims c JOIN join_requests j ON j.github_id = c.github_id LEFT JOIN instant i ON i.github_id = c.github_id
     WHERE j.status = 'joined' AND i.github_id IS NULL`,
  );

async function welcome(w: Waiting) {
  const t = Date.now();
  const listed = await readJson<Snapshot | null>(paths.snapshot, null);
  if (listed?.people.some((p) => p.ghId === w.github_id)) return void (await save(w.github_id, null)); // the board has them
  const file = joinedFile(w.login);
  const github = await fetchGitHub(w.login);
  await writeJson(file, github);
  const raw: PersonRaw = { key: w.login.toLowerCase(), sources: ["joined"], github, leetcode: [] };
  const join: JoinRow = { github_id: w.github_id, login: w.login, class_of: w.class_of, dept: w.dept, created_at: w.created_at, status: "joined", college: w.college };
  const placed = place(raw, w, join, {
    people: await readJson<PersonRaw[]>(paths.people, []),
    claims: await readClaims(),
    manual: await readYaml<Manual>(paths.manual, {}),
    suppress: await readYaml<string[]>(paths.suppress, []),
  });
  const data = placed && instantOf(placed.person, placed.of, await photoOf(placed.photo));
  await save(w.github_id, data);
  log(`${w.login}: ${data ? `#${data.rank ?? "-"} of ${data.of}, BQ ${data.bq}` : "not listed"} after ${Math.round((Date.now() - t) / 1000)} s`);
  if (!data) return;
  unpublished.set(w.github_id, 0);
  await run("notify", `Builders of TIU: github.com/${w.login} just joined: ${data.rank ? `#${data.rank} of ${data.of} on GitHub` : "resting, no rank yet"}, BQ ${data.bq}. They're on the board already; their full page follows within the hour. Not at TIU? Tell me and I'll take them off.`);
}

/** Adarsh said no (manual.yaml `reject_tiu`, or suppress.yaml): off the board now, not with the next publish. */
export const refused = (login: string, manual: Manual, suppress: string[]) =>
  [...(manual.reject_tiu ?? []), ...suppress].some((s) => s.toLowerCase() === login.toLowerCase());

async function takeOff() {
  if (!unpublished.size) return;
  const manual = await readYaml<Manual>(paths.manual, {});
  const suppress = await readYaml<string[]>(paths.suppress, []);
  for (const c of await sql<{ github_id: string; login: string }>("SELECT i.github_id, c.login FROM instant i JOIN claims c ON c.github_id = i.github_id WHERE i.data IS NOT NULL"))
    if (refused(c.login, manual, suppress)) {
      await save(c.github_id, null);
      unpublished.delete(c.github_id);
      log(`${c.login}: taken off`);
    }
}

/** Starts the job that publishes claims (scripts/claims.sh) until the live site has everyone who joined. */
async function publish() {
  if (!unpublished.size) return;
  const live = (await (await fetch(`${SITE}/claim-index.json`, { signal: AbortSignal.timeout(20_000) })).json()) as { byNode: Record<string, string> };
  for (const id of unpublished.keys()) if (live.byNode[id]) unpublished.delete(id);
  const due = [...unpublished].filter(([, at]) => Date.now() - at > AGAIN_MS).map(([id]) => id);
  if (!due.length) return;
  // does nothing while that job is already running, so it is tried again in 10 minutes
  await run("systemctl", "--user", "start", "--no-block", "tiu-leaderboard-claims.service");
  for (const id of due) unpublished.set(id, Date.now());
  log(`started a publish for ${due.length}`);
}

async function main() {
  mkdirSync(paths.joined, { recursive: true });
  // after a restart: whoever was worked out but isn't on the site yet
  for (const r of await sql<{ github_id: string }>("SELECT github_id FROM instant WHERE data IS NOT NULL").catch(() => [])) unpublished.set(r.github_id, 0);
  const busy = new Set<string>();
  const next = new Map<string, number>(); // don't ask a GitHub that isn't answering again at once
  let failing = 0;
  let lastPublish = 0;
  log("watching for people who join");
  for (;;) {
    try {
      for (const w of await waiting()) {
        if (busy.has(w.github_id) || busy.size >= 3 || (next.get(w.github_id) ?? 0) > Date.now()) continue;
        busy.add(w.github_id);
        void welcome(w)
          .catch(async (e) => {
            log(`${w.login}: ${(e as Error).message}`);
            next.set(w.github_id, Date.now() + 30_000);
            if (e instanceof NotFound) await save(w.github_id, null).catch(() => {});
          })
          .finally(() => busy.delete(w.github_id));
      }
      if (Date.now() - lastPublish > PUBLISH_MS) {
        lastPublish = Date.now();
        await takeOff();
        await publish();
      }
      failing = 0;
    } catch (e) {
      if (failing++ % 60 === 0) log((e as Error).message); // once, then every few minutes
    }
    await Bun.sleep(Math.min(LOOK_MS * 2 ** Math.min(failing, 4), 60_000));
  }
}

if (import.meta.main) await main();

// Keeps the site minutes behind GitHub and LeetCode, not hours (ADR 0015). Always on, in two halves:
//
// It looks:
//   every 5 s      has anyone claimed, joined, linked LeetCode or changed their settings?
//   every 7 s      has anyone pushed, merged or starred up? (50 people a question; everyone within 2 minutes, the 50 who pushed last every minute)
//   every 2 min    has anyone solved something? (and, when GitHub has trouble with small looks, the line above for everyone at once: pace.ts)
//   all the time   whoever we asked about longest ago, for what a push doesn't show: name, photo, bio, links
//   every 5 min    what was said on project pages, to tell Adarsh (talk-news.ts)
//   every 30 min   the projects looked at longest ago, each once a week: their picture, live link and tools (projects.ts), and whether they go on /projects (pick.ts)
//   every hour     which pages are new, changed or gone, to tell Bing and others (web/scripts/indexnow.ts)
//   once a day     new students and hackathons
//
// And it works through whoever changed, a few at a time, the people who are waiting for it first: fetch.ts asks about them
// again, build.ts ranks everyone, and web/scripts/release.ts puts the result live. Nothing is released when nothing on the
// site would change. Then web/scripts/ready.ts opens the profiles it did change, so no visitor waits for one to be drawn. SIGUSR1 asks for a round now: someone was taken off by hand (docs/OPERATIONS.md).
import { createHash } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { AT_A_TIME, known, type Known, longestAgo, lookAtGitHub, lookAtLeetCode, lookInParts, type Mark, movedOnGitHub, movedOnLeetCode, whoseTurn } from "./changes";
import type { PersonRaw } from "./fetch";
import { sql } from "./lib/d1";
import { FIRST, Line, onlyMoved, seen, type Task } from "./line";
import { paths, readJson, writeJson } from "./lib/paths";
import { beside, gate } from "./lib/pool";
import { type Asked, Pace, trouble } from "./pace";
import type { Unsafe } from "./safe-links";
import { ShortFetches } from "./short";

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const EVERY = { claims: 5 * SECOND, ready: 2 * MINUTE, look: 2 * MINUTE, codes: 5 * MINUTE, talk: 5 * MINUTE, stars: 10 * MINUTE, oldest: 3 * MINUTE, projects: 30 * MINUTE, private: HOUR, search: HOUR, day: 24 * HOUR };
/** People fetched in one go: few, so someone who has just joined never waits behind many. */
const BATCH = 6;
/** A few usually take under a minute: after this they go one by one (line.ts). One huge account alone may take longer,
 *  every few hours, and is dropped as soon as someone joins. */
const TOGETHER = 2 * MINUTE;
const ALONE = 8 * MINUTE;
/** Asked about longest ago, each time there is nothing better to do: everyone within about 7 hours. */
const OLDEST = 6;
const RECENT = 5 * HOUR;
/** Small looks until everyone was asked about, and the time that takes: as long as looks at everyone at once were apart, so small
 *  ones ask GitHub no more than those did, without the burst. */
const LOOKS = 2;
const TURN = 126 * SECOND;
/** Projects looked at in one go: up to 960 a day, so a thousand that are due together take a day and never one long run. */
const PROJECTS = 20;
const STATE = join(paths.cache, "watch.json");
const PIPELINE = join(import.meta.dir, "..");
const WEB = join(PIPELINE, "..", "web");

type State = {
  /** GitHub id -> what the last look saw */
  marks: Record<string, string>;
  claims: string;
  /** what is live, so the same isn't released twice */
  live: string;
  /** something was fetched that hasn't been released yet: a step after it failed */
  owed?: boolean;
  at: Partial<Record<keyof typeof EVERY, number>>;
};
const log = (s: string) => console.log(`${new Date().toISOString()} ${s}`);

/** Runs a step and returns what it printed. It throws on failure, with the last lines. */
async function step(cmd: string[], env: Record<string, string> = {}, cwd = PIPELINE, limit = 10 * MINUTE, signal?: AbortSignal): Promise<string> {
  const p = Bun.spawn(cmd, { cwd, env: { ...process.env, ...env }, stdout: "pipe", stderr: "pipe", timeout: limit, signal });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (code !== 0) throw new Error(`${cmd.slice(1).join(" ")}: ${(err.trim() || out.trim()).split("\n").slice(-4).join(" | ").slice(0, 400)}`);
  return out;
}

/** Everything the site shows, without the times it was made. */
async function contents(): Promise<string> {
  const files = await Promise.all([paths.snapshot, paths.activity, paths.projects, paths.hackathons, paths.repo, paths.removed, paths.submitted, paths.picks].map((f) => readJson<Record<string, unknown> | null>(f, null)));
  const { urls = [], hosts = [] } = await readJson<Partial<Unsafe>>(paths.unsafe, {});
  files.push({ urls, hosts });
  const TIMES = new Set(["generatedAt", "dataAt", "checkedAt"]);
  return createHash("sha256").update(JSON.stringify(files, (k, v) => (TIMES.has(k) ? undefined : v))).digest("hex");
}

async function release(s: State): Promise<boolean> {
  const now = await contents();
  if (now === s.live) return false;
  const out = await step(["bun", "scripts/release.ts", "--bucket", process.env.RELEASE_BUCKET!, "--site", process.env.RELEASE_SITE!], {}, WEB);
  s.live = now;
  log(out.trim().split("\n").at(-1)!);
  return true;
}

async function claimsMark(): Promise<string> {
  const [m] = await sql<{ claims: string; joins: string; projects: string; queued: number }>(
    "SELECT (SELECT COUNT(*) || ' ' || COALESCE(MAX(updated_at), '') FROM claims) AS claims, (SELECT COUNT(*) || ' ' || COALESCE(MAX(created_at), '') || ' ' || COALESCE(SUM(status = 'joined'), 0) FROM join_requests) AS joins, (SELECT COUNT(*) || ' ' || COALESCE(MAX(updated_at), '') FROM projects) AS projects, (SELECT COUNT(*) FROM lc_challenges WHERE queued = 1 AND expires_at > unixepoch()) AS queued",
  );
  // a LeetCode code we couldn't check is tried again every few minutes, until it runs out
  return JSON.stringify([m, m?.queued ? Math.floor(Date.now() / EVERY.codes) : 0]);
}

const line = new Line();

const roster = async () => known(await readJson<PersonRaw[]>(paths.people, []));

const pace = new Pace();
/** One look at GitHub at a time: an old answer must never come in after a newer one. */
const one = gate(1);

function queue(people: Known[], github: Map<string, Mark>, s: State) {
  const moved = new Set(movedOnGitHub(people, github, s.marks));
  for (const p of people) {
    const m = p.id && github.get(p.id);
    if (!m) continue;
    if (moved.has(p.key)) line.add(p.key, { why: "GitHub", mark: { id: p.id!, mark: m.mark } });
    else s.marks[p.id!] ??= m.mark;
  }
}

/** Small looks at GitHub, for as long as we run and GitHub has no trouble with them. They only read, so they go on beside the
 *  work, which takes a minute itself. Each question takes its share of TURN, also one asked again: the load stays the same. */
async function keepLooking(s: State) {
  if (pace.off) return log("looking at everyone at once");
  const asked = new Map<string, number>();
  let small = true;
  for (;;) {
    const t = Date.now();
    if (small !== pace.small) log((small = pace.small) ? "small looks again" : `${pace.why}: looking at everyone at once for ${Math.round(pace.left / MINUTE)} min`);
    if (small)
      await one(async () => {
        const people = await roster();
        const ids = people.flatMap((p) => p.id ?? []);
        await lookInParts(whoseTurn(ids, s.marks, asked, LOOKS), (some) => queue(people, some, s), pace, TURN / Math.max(1, Math.ceil(ids.length / AT_A_TIME)));
      }).catch((e) => log(`look: ${(e as Error).message}`));
    await Bun.sleep(Math.max(0, t + EVERY.claims - Date.now()));
  }
}

/** Asks about everyone and queues who moved. Only reads, so it runs beside the work. `github` is false while small looks do that part. */
async function look(s: State, github: boolean) {
  const people = await roster();
  // LeetCode has no official API: when it doesn't answer, the board goes on without it
  const asked: Asked[] = [];
  const [seen, solved] = await Promise.all([
    lookAtGitHub(github ? people.flatMap((p) => p.id ?? []) : [], (q) => asked.push(q)),
    lookAtLeetCode([...new Set(people.flatMap((p) => p.leetcode.map((l) => l.username)))]).catch((e) => {
      log((e as Error).message);
      return new Map<string, number>();
    }),
  ]);
  const wrong = trouble(asked);
  if (wrong) log(`look at everyone: ${wrong}`);
  queue(people, seen, s);
  for (const k of movedOnLeetCode(people, solved)) line.add(k, { why: "LeetCode" });
}

/** New students and hackathons. */
async function newDay() {
  await step(["bun", "src/discover.ts"], {}, PIPELINE, 30 * MINUTE).catch((e) => log((e as Error).message));
  await step(["bun", "src/hackathons.ts"]).catch((e) => log((e as Error).message));
  const have = new Set((await roster()).map((p) => p.key));
  for (const c of await readJson<{ github?: string }[]>(paths.candidates, [])) if (c.github && !have.has(c.github.toLowerCase())) line.add(c.github.toLowerCase(), { why: "a new student" });
}

/**
 * Fetches these people. It stops when it takes too long, and when someone claims, joins or changes a setting meanwhile: they
 * are waiting for it, these aren't. fetch.ts writes its result in one go at the end, so stopping it loses nothing else.
 */
async function ask(batch: [string, Task][], waiting: boolean, claims: string, limit: number): Promise<"done" | "too slow" | "put off"> {
  const stop = new AbortController();
  const t = Date.now();
  let better = false;
  const look = setInterval(async () => {
    if (waiting || (await claimsMark().catch(() => claims)) === claims) return;
    better = true;
    stop.abort();
  }, EVERY.claims);
  try {
    const out = await step(["bun", "src/fetch.ts"], { FETCH_ALL: waiting ? "" : "1", SETTING: waiting ? "1" : "", ONLY: batch.map(([k]) => k).join(","), MOVED: onlyMoved(batch).join(",") }, PIPELINE, limit, stop.signal);
    for (const l of out.split("\n")) if (l.startsWith("check: ")) log(l);
    return "done";
  } catch (e) {
    if (better) return "put off";
    if (Date.now() - t >= limit) return "too slow";
    throw e;
  } finally {
    clearInterval(look);
  }
}

/** One round of work: whoever is first in line, then a release. */
async function work(s: State, claims: string) {
  const t = Date.now();
  const asked = claims !== s.claims;
  const owed = s.owed;
  if (asked) {
    const out = await step(["bun", "src/claims-sync.ts"]);
    for (const k of out.match(/^only=(.*)$/m)?.[1]?.split(",") ?? []) if (k) line.add(k, { why: "claims" });
  }
  // Someone who changed a setting is waiting for it, so they go on their own (line.ts), and GitHub isn't asked again about
  // people we have its answer for (fetch.ts): linking LeetCode takes seconds, asking about 158 repos half a minute.
  // A change nobody has to be fetched for (a department, an unclaim) goes out without the others.
  const first = line.next(BATCH);
  const waiting = first.some(([, x]) => x.why === "claims");
  const batch = asked && !waiting ? [] : first;
  s.owed = true;
  if (batch.length) {
    const before = new Map((await roster()).map((p) => [p.key, p.fetchedAt]));
    const limit = waiting || batch.length > 1 ? TOGETHER : ALONE;
    const asking = Date.now();
    const got = await ask(batch, waiting, claims, limit);
    const slow = Date.now() - asking > TOGETHER;
    if (got !== "done") {
      s.owed = owed || asked;
      if (asked) s.claims = claims; // read, and kept in claims-pending.json until it is live
      if (got === "too slow") line.tooSlow(batch.map(([k]) => k));
      log(`${batch.map(([k]) => k).join(", ")}: ${got} after ${Math.round((Date.now() - t) / 1000)} s`);
      return asked;
    }
    const after = new Map((await roster()).map((p) => [p.key, p.fetchedAt]));
    for (const [k] of batch) {
      // whoever GitHub didn't answer for keeps their old mark and is asked about again later
      if (waiting ? !after.get(k) : after.get(k) === before.get(k)) line.noAnswer(k);
      else line.done(k, slow);
    }
    for (const m of seen(batch, before, after)) s.marks[m.id] = m.mark;
  }
  await step(["bun", "src/build.ts"]);
  // when Google doesn't answer, what it said last still counts
  await step(["bun", "src/safe-links.ts"]).catch((e) => log((e as Error).message));
  const went = await release(s);
  s.owed = false;
  rmSync(paths.claimsPending, { force: true }); // live now; until then every round has them again (claims-sync.ts)
  s.claims = claims;
  await writeJson(STATE, s);
  const whys = FIRST.map((w) => [batch.filter(([, x]) => x.why === w).length, w] as const).flatMap(([n, w]) => (n ? `${n} ${w}` : []));
  log(`${[...(asked ? ["settings"] : []), ...whys].join(", ") || "again"}: ${went ? "live" : "nothing to show"} after ${Math.round((Date.now() - t) / 1000)} s${line.size ? `, ${line.size} waiting` : ""}`);
  return asked;
}

async function main() {
  for (const k of ["RELEASE_BUCKET", "RELEASE_SITE", "RELEASE_KEY", "CLOUDFLARE_API_TOKEN"]) if (!process.env[k]) throw new Error(`${k} is not set`);
  const s: State = { marks: {}, claims: "", live: "", at: {}, ...(await readJson<Partial<State>>(STATE, {})) };
  const last: Partial<Record<keyof typeof EVERY, number>> = { day: s.at.day };
  const due = (k: keyof typeof EVERY) => Date.now() - (last[k] ?? 0) >= EVERY[k] && !!(last[k] = Date.now());
  let looking = false;
  let picturing = false;
  /** Looks at projects beside the work, since pages of other sites can be slow. One run at a time: each writes the whole list. */
  const picture = beside(async (...which: string[]) => {
    picturing = true;
    await step(["timeout", "300", "bash", "../web/scripts/heavy.sh", "bun", "src/projects.ts", ...which])
      // a picture is what decides whether a project goes on /projects by itself
      .then(() => step(["bun", "src/pick.ts"]).then((out) => log(out.trim().split("\n").at(-1)!), (e) => log((e as Error).message)))
      .then(() => (poked = true), (e) => log((e as Error).message));
    picturing = false;
  });
  /** Weeks of private work: GitHub can take a while to count them, and nobody's setting waits for that. */
  const countPrivate = beside(() => step(["bun", "src/private-work.ts"]).then(() => (poked = true), (e) => log((e as Error).message)));
  let readying: Promise<unknown> | null = null;
  /** Has the profiles that changed drawn before anyone asks for them: a few after a release, everyone after a deploy. */
  const ready = () => {
    readying ??= step(["bun", "scripts/ready.ts", "--bucket", process.env.RELEASE_BUCKET!, "--site", process.env.RELEASE_SITE!], {}, WEB)
      .then((out) => out.trim() && log(out.trim().split("\n").at(-1)!), (e) => log((e as Error).message))
      .finally(() => {
        readying = null;
      });
  };
  void keepLooking(s);
  let failing = 0;
  /** something changed that the next round should show */
  let poked = false;
  process.on("SIGUSR1", () => {
    poked = true;
  });
  const off = process.env.SHORT_FETCH === "off" ? "everyone fetched in full (SHORT_FETCH=off)" : (await ShortFetches.load()).off();
  log(off ? `watching, ${off}` : "watching");
  for (;;) {
    try {
      if (!looking && due("look")) {
        looking = true;
        void (pace.small ? look(s, false) : one(() => look(s, true)))
          .catch((e) => log(`look: ${(e as Error).message}`))
          .finally(() => {
            looking = false;
          });
      }
      // both beside the work: they can take minutes, and someone may join meanwhile
      if (due("stars")) void step(["bun", "src/repo.ts"]).then(() => (poked = true), (e) => log((e as Error).message));
      if (due("talk")) void step(["bun", "src/talk-news.ts"]).catch((e) => log((e as Error).message));
      if (due("search")) void step(["bun", "scripts/indexnow.ts", "--bucket", process.env.RELEASE_BUCKET!, "--site", process.env.RELEASE_SITE!], {}, WEB).then((out) => out.trim() && log(out.trim()), (e) => log((e as Error).message));
      if (due("day")) {
        s.at.day = Date.now();
        void newDay().then(() => (poked = true), (e) => log((e as Error).message));
      }
      if (!readying && due("ready")) ready();
      if (due("private")) countPrivate();
      if (!picturing && due("projects")) picture("--most", String(PROJECTS));
      const claims = await claimsMark();
      // the queue is otherwise empty, so this is the time for whoever was asked about longest ago
      if (!line.size && claims === s.claims && due("oldest"))
        for (const k of longestAgo((await roster()).filter((p) => !line.resting(p.key)), OLDEST, RECENT)) line.add(k, { why: "longest ago" });
      // one that comes during a round gets a round of its own: this one may have read the lists already
      if (poked) {
        poked = false;
        s.owed = true;
      }
      if (claims !== s.claims || line.size || s.owed || !s.live) {
        const asked = await work(s, claims);
        // pictures of projects someone just picked follow with the next release
        if (asked) {
          picture("--new");
          countPrivate();
        }
        ready();
      }
      failing = 0;
    } catch (e) {
      failing++;
      log(`failed (${failing}): ${(e as Error).message}`);
      // a site that stays still for half an hour is worth a message, once
      if (failing === 15 && !process.env.QUIET) await Bun.spawn(["notify", `Builders of TIU: scores haven't updated for half an hour. ${(e as Error).message}`]).exited.catch(() => 1);
    }
    await Bun.sleep(failing ? Math.min(EVERY.claims * 2 ** failing, 2 * MINUTE) : EVERY.claims);
  }
}

if (import.meta.main) await main();

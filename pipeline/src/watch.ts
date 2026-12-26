// Keeps the site minutes behind GitHub and LeetCode, not hours (ADR 0015). Always on, in two halves:
//
// It looks:
//   every 5 s      has anyone claimed, joined, linked LeetCode or changed their settings?
//   every 2 min    has anyone pushed, merged, starred up or solved something? (changes.ts asks about everyone at once)
//   all the time   whoever we asked about longest ago, for what a push doesn't show: name, photo, bio, links
//   once a day     new students and hackathons
//
// And it works through whoever changed, a few at a time, the people who are waiting for it first: fetch.ts asks about them
// again, build.ts ranks everyone, and web/scripts/release.ts puts the result live. Nothing is released when nothing on the
// site would change. SIGUSR1 asks for a round now: someone was taken off by hand (docs/OPERATIONS.md).
import { createHash } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { type Known, known, longestAgo, lookAtGitHub, lookAtLeetCode, movedOnGitHub, movedOnLeetCode } from "./changes";
import type { PersonRaw } from "./fetch";
import { sql } from "./lib/d1";
import { paths, readJson, writeJson } from "./lib/paths";

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const EVERY = { claims: 5 * SECOND, look: 2 * MINUTE, stars: 10 * MINUTE, oldest: 3 * MINUTE, day: 24 * HOUR };
/** People fetched in one go: few, so someone who has just joined never waits behind many. */
const BATCH = 6;
/** Asked about longest ago, each time there is nothing better to do: everyone within about 7 hours. */
const OLDEST = 6;
const RECENT = 5 * HOUR;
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
async function step(cmd: string[], env: Record<string, string> = {}, cwd = PIPELINE, limit = 10 * MINUTE): Promise<string> {
  const p = Bun.spawn(cmd, { cwd, env: { ...process.env, ...env }, stdout: "pipe", stderr: "pipe", timeout: limit });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (code !== 0) throw new Error(`${cmd.slice(1).join(" ")}: ${(err.trim() || out.trim()).split("\n").slice(-4).join(" | ").slice(0, 400)}`);
  return out;
}

/** Another publish of the same data is running (the old scheduled sync, while both exist): GitHub's allowance is shared. */
async function busy(): Promise<boolean> {
  const lock = process.env.WATCH_YIELD_LOCK;
  return !!lock && (await Bun.spawn(["flock", "-n", lock, "true"], { stdout: "ignore", stderr: "ignore" }).exited) !== 0;
}

/** Everything the site shows, without the times it was made. */
async function contents(): Promise<string> {
  const files = await Promise.all([paths.snapshot, paths.activity, paths.projects, paths.hackathons, paths.repo, paths.removed].map((f) => readJson<Record<string, unknown> | null>(f, null)));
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

const claimsMark = async () =>
  JSON.stringify(
    await sql(
      "SELECT (SELECT COUNT(*) || ' ' || COALESCE(MAX(updated_at), '') FROM claims) AS claims, (SELECT COUNT(*) || ' ' || COALESCE(MAX(created_at), '') || ' ' || COALESCE(SUM(status = 'joined'), 0) FROM join_requests) AS joins, (SELECT COUNT(*) FROM lc_challenges WHERE queued = 1) AS queued",
    ),
  );

/** Who is to be fetched, and why. `mark` is what the look saw, remembered once they have been fetched. */
type Task = { why: "claims" | "GitHub" | "LeetCode" | "a new student" | "longest ago"; mark?: { id: string; mark: string } };
const queue = new Map<string, Task>();
const FIRST: Task["why"][] = ["claims", "GitHub", "LeetCode", "a new student", "longest ago"];
const add = (key: string, t: Task) => {
  const has = queue.get(key);
  if (!has || FIRST.indexOf(t.why) <= FIRST.indexOf(has.why)) queue.set(key, { ...has, ...t });
};
const next = (n: number) => [...queue].sort((a, b) => FIRST.indexOf(a[1].why) - FIRST.indexOf(b[1].why)).slice(0, n);

const roster = async () => known(await readJson<PersonRaw[]>(paths.people, []));

/** Asks about everyone and queues who moved. Only reads, so it runs beside the work. */
async function look(s: State) {
  const people = await roster();
  // LeetCode has no official API: when it doesn't answer, the board goes on without it
  const [github, solved] = await Promise.all([
    lookAtGitHub(people.flatMap((p) => p.id ?? [])),
    lookAtLeetCode([...new Set(people.flatMap((p) => p.leetcode.map((l) => l.username)))]).catch((e) => {
      log((e as Error).message);
      return new Map<string, number>();
    }),
  ]);
  const moved = new Set(movedOnGitHub(people, github, s.marks));
  for (const p of people) {
    const m = p.id && github.get(p.id);
    if (!m) continue;
    if (moved.has(p.key)) add(p.key, { why: "GitHub", mark: { id: p.id!, mark: m.mark } });
    else s.marks[p.id!] ??= m.mark;
  }
  for (const k of movedOnLeetCode(people, solved)) add(k, { why: "LeetCode" });
}

/** New students and hackathons. */
async function newDay() {
  await step(["bun", "src/discover.ts"], {}, PIPELINE, 30 * MINUTE).catch((e) => log((e as Error).message));
  await step(["bun", "src/hackathons.ts"]).catch((e) => log((e as Error).message));
  const have = new Set((await roster()).map((p) => p.key));
  for (const c of await readJson<{ github?: string }[]>(paths.candidates, [])) if (c.github && !have.has(c.github.toLowerCase())) add(c.github.toLowerCase(), { why: "a new student" });
}

/** One round of work: whoever is first in line, then a release. */
async function work(s: State, claims: string) {
  const t = Date.now();
  const asked = claims !== s.claims;
  if (asked) {
    const out = await step(["bun", "src/claims-sync.ts"]);
    for (const k of out.match(/^only=(.*)$/m)?.[1]?.split(",") ?? []) if (k) add(k, { why: "claims" });
    await step(["bun", "src/private-work.ts"]).catch((e) => log((e as Error).message));
  }
  // Someone who changed a setting is waiting for it, so they go on their own, and GitHub isn't asked again about people it was
  // asked about within hours (fetch.ts): linking LeetCode takes seconds, asking about 158 repos half a minute.
  const waiting = next(BATCH).filter(([, x]) => x.why === "claims");
  const batch = waiting.length ? waiting : next(BATCH);
  s.owed = true;
  if (batch.length) {
    const before = new Map((await roster()).map((p) => [p.key, p.fetchedAt]));
    await step(["bun", "src/fetch.ts"], { FETCH_ALL: waiting.length ? "" : "1", ONLY: batch.map(([k]) => k).join(",") });
    const after = new Map((await roster()).map((p) => [p.key, p.fetchedAt]));
    for (const [k, task] of batch) {
      queue.delete(k);
      // whoever GitHub didn't answer for keeps their old mark, so the next look finds them again
      if (task.mark && after.get(k) !== before.get(k)) s.marks[task.mark.id] = task.mark.mark;
    }
  }
  await step(["bun", "src/build.ts"]);
  const went = await release(s);
  s.owed = false;
  rmSync(paths.claimsPending, { force: true }); // live now; until then every round has them again (claims-sync.ts)
  s.claims = claims;
  await writeJson(STATE, s);
  const whys = FIRST.map((w) => [batch.filter(([, x]) => x.why === w).length, w] as const).flatMap(([n, w]) => (n ? `${n} ${w}` : []));
  log(`${[...(asked ? ["settings"] : []), ...whys].join(", ") || "again"}: ${went ? "live" : "nothing to show"} after ${Math.round((Date.now() - t) / 1000)} s${queue.size ? `, ${queue.size} waiting` : ""}`);
  return asked;
}

async function main() {
  for (const k of ["RELEASE_BUCKET", "RELEASE_SITE", "RELEASE_KEY", "CLOUDFLARE_API_TOKEN"]) if (!process.env[k]) throw new Error(`${k} is not set`);
  const s: State = { marks: {}, claims: "", live: "", at: {}, ...(await readJson<Partial<State>>(STATE, {})) };
  const last: Partial<Record<keyof typeof EVERY, number>> = { day: s.at.day };
  const due = (k: keyof typeof EVERY) => Date.now() - (last[k] ?? 0) >= EVERY[k] && !!(last[k] = Date.now());
  let looking = false;
  let picturing: Promise<unknown> | null = null;
  let failing = 0;
  let poked = false;
  process.on("SIGUSR1", () => {
    poked = true;
  });
  log("watching");
  for (;;) {
    try {
      if (await busy()) {
        await Bun.sleep(EVERY.look);
        continue;
      }
      if (!looking && due("look")) {
        looking = true;
        void look(s)
          .catch((e) => log(`look: ${(e as Error).message}`))
          .finally(() => {
            looking = false;
          });
      }
      if (due("stars")) await step(["bun", "src/repo.ts"]).then(() => (s.owed = true), (e) => log((e as Error).message));
      if (due("day")) {
        s.at.day = Date.now();
        await newDay();
      }
      const claims = await claimsMark();
      // the queue is otherwise empty, so this is the time for whoever was asked about longest ago
      if (!queue.size && claims === s.claims && due("oldest")) for (const k of longestAgo(await roster(), OLDEST, RECENT)) add(k, { why: "longest ago" });
      // one that comes during a round gets a round of its own: this one may have read the lists already
      if (poked) {
        poked = false;
        s.owed = true;
      }
      if (claims !== s.claims || queue.size || s.owed || !s.live) {
        const asked = await work(s, claims);
        // pictures of projects someone just picked: slow, so they follow on their own, with the next release
        if (asked && !picturing)
          picturing = step(["timeout", "300", "bash", "../web/scripts/heavy.sh", "bun", "src/projects.ts", "--new"])
            .then(() => (s.owed = true), (e) => log((e as Error).message))
            .finally(() => {
              picturing = null;
            });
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

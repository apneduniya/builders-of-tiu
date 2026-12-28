// The watcher runs it when someone claims, joins or changes a setting: read the site's claim database, finish LeetCode checks the site couldn't
// reach LeetCode for, and write data/private/claims.json for the build. Prints "changed", "retry" or "same".
// Needs CLOUDFLARE_API_TOKEN (~/.secrets/agent.env); nothing here is public.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod } from "node:fs/promises";
import { claimMessage, type ClaimRow, ClaimsFile, joinedRows, type JoinRow, unfetched } from "./claims";
import { joinedFile, type PersonRaw } from "./fetch";
import { sql } from "./lib/d1";
import { paths, readJson, writeJson } from "./lib/paths";
import { type ProjectRow, readEntry } from "./project-schema";
import { type Entry, isOff } from "./submitted";
import type { Snapshot } from "./schema";
import { fetchLeetCodeSummary } from "./sources/leetcode";

// What the site stored is checked again before LeetCode is asked about it
const NODE_ID = /^[A-Za-z0-9_=-]{1,100}$/;
const HANDLE = /^[A-Za-z0-9_-]{1,40}$/;
const CODE = /^tiu-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

type Challenge = { github_id: string; handle: string; code: string; expires_at: number };

/** Codes queued because LeetCode blocked the site: check them from here and record the result. */
export async function finishQueued(now = Date.now()): Promise<number> {
  const queued = await sql<Challenge>("SELECT github_id, handle, code, expires_at FROM lc_challenges WHERE queued = 1 AND expires_at > ?1", Math.floor(now / 1000));
  let verified = 0;
  for (const c of queued) {
    if (!NODE_ID.test(c.github_id) || !HANDLE.test(c.handle) || !CODE.test(c.code)) continue;
    const summary = await fetchLeetCodeSummary(c.handle).catch(() => undefined);
    if (summary === undefined || summary === null || !summary.includes(c.code)) continue;
    const taken = await sql<{ n: number }>("SELECT count(*) AS n FROM claims WHERE lower(leetcode) = lower(?1) AND leetcode_verified_at IS NOT NULL AND github_id != ?2", c.handle, c.github_id);
    if (taken[0]?.n) continue;
    const at = new Date(now).toISOString();
    await sql("UPDATE claims SET leetcode = ?1, leetcode_verified_at = ?2, updated_at = ?2 WHERE github_id = ?3", c.handle, at, c.github_id);
    await sql("DELETE FROM lc_challenges WHERE github_id = ?1", c.github_id);
    verified++;
  }
  if (queued.length) console.log(`leetcode: ${verified} of ${queued.length} queued codes verified`);
  return verified;
}

export async function exportClaims(): Promise<ClaimsFile> {
  const claims = await sql<ClaimRow>(
    "SELECT github_id, person_id, login, class_of, dept, linkedin, leetcode, leetcode_verified_at, hidden, claimed_at, app_installation_id, pins FROM claims ORDER BY claimed_at",
  );
  const joins = await sql<JoinRow>("SELECT github_id, login, class_of, dept, created_at, status, college FROM join_requests ORDER BY created_at");
  return ClaimsFile.parse({ exportedAt: new Date().toISOString(), claims, joins });
}

const digest = (f: ClaimsFile) => createHash("sha256").update(JSON.stringify({ c: f.claims, j: f.joins })).digest("hex");

/** What people added to /projects, for the release, the pictures and the link check. */
const exportProjects = async (): Promise<Entry[]> => {
  const listed = (await readJson<Snapshot | null>(paths.snapshot, null))?.people ?? [];
  const byNode = Object.fromEntries(listed.flatMap((p) => (p.ghId ? [[p.ghId, p.id]] : [])));
  return (await sql<ProjectRow>("SELECT repo, github_id, person_id, data, off, added_at FROM projects ORDER BY added_at, repo")).flatMap((r) => readEntry(r, byNode));
};

/** New ones go up without a check, so Adarsh hears of each (ADR 0018). */
export function projectMessage(prev: Entry[], now: Entry[]): string | null {
  const had = new Set(prev.filter((e) => !isOff(e)).map((e) => e.repo.toLowerCase()));
  const fresh = now.flatMap((e) => (isOff(e) || had.has(e.repo.toLowerCase()) ? [] : [e]));
  if (!fresh.length) return null;
  return `Builders of TIU: ${fresh.length === 1 ? "a new project" : `${fresh.length} new projects`} on /projects.\n${fresh.map((e) => `*${e.name}* by ${e.person}: ${e.does}\n${e.live}${e.tag ? `\nNew tag they wrote: _${e.tag}_` : ""}`).join("\n")}\nNot right? Tell me and I'll take it down.`;
}

async function main() {
  await finishQueued();
  const file = await exportClaims();
  const prevFile = Bun.file(paths.claims);
  const prev = (await prevFile.exists()) ? ClaimsFile.parse(await prevFile.json()) : null;
  const [was, added] = [await readJson<Entry[] | null>(paths.submitted, null), await exportProjects()];
  const changed = !prev || digest(prev) !== digest(file) || JSON.stringify(was ?? []) !== JSON.stringify(added);
  // people whose verified LeetCode we haven't fetched yet: the job refreshes just them
  const fresh = file.claims.filter((c) => c.leetcode_verified_at && !prev?.claims.some((p) => p.github_id === c.github_id && p.leetcode === c.leetcode && p.leetcode_verified_at));
  // and people who removed theirs: until they are fetched again the site goes on showing it
  const unlinked = file.claims.filter((c) => {
    const was = prev?.claims.find((p) => p.github_id === c.github_id);
    return was?.leetcode_verified_at && !c.leetcode_verified_at;
  });
  // people who picked other projects: one of them may be a repo we haven't fetched (fetch.ts)
  const picked = file.claims.filter((c) => c.pins && prev?.claims.find((p) => p.github_id === c.github_id)?.pins !== c.pins);
  // and people who joined since the last run: nothing about them has been fetched
  const before = new Set(joinedRows(prev).map((j) => j.github_id));
  const joined = joinedRows(file).filter((j) => !before.has(j.github_id));
  // Left by a run that didn't reach the site: its changes still need publishing, though claims.json already has them.
  // Written before claims.json, so a run stopped in between is tried again too.
  const waiting = await readJson<string[] | null>(paths.claimsPending, null);
  // someone GitHub didn't answer for last time is asked about again, until their data is here
  const missing = unfetched(file, await readJson<PersonRaw[]>(paths.people, []));
  const only = [...new Set([...(waiting ?? []), ...[...fresh, ...unlinked, ...picked, ...joined].map((r) => r.login.toLowerCase()), ...missing])];
  if (changed || waiting) await writeJson(paths.claimsPending, only);
  await Bun.write(paths.claims, JSON.stringify(file, null, 1));
  await chmod(paths.claims, 0o600);
  await writeJson(paths.submitted, added);
  console.log(`claims: ${file.claims.length}, join requests: ${file.joins.filter((j) => j.status === "pending").length} pending`);
  console.log(`only=${only.join(",")}`);
  // nobody checks joiners first (ADR 0012), so Adarsh hears about every claim
  const texts = [claimMessage(prev, file, (login) => existsSync(joinedFile(login))), projectMessage(was ?? [], added)];
  for (const text of texts) {
    if (!text || process.env.QUIET) continue;
    try {
      await Bun.spawn(["notify", text], { stdout: "ignore", stderr: "ignore" }).exited;
    } catch {
      console.error("couldn't tell Adarsh what is new"); // no notify here; review.md has them too
    }
  }
  // "retry": nothing new but people still to fetch, so there is something to publish only if that works
  console.log(changed || waiting ? "changed" : missing.length ? "retry" : "same");
}

if (import.meta.main) await main();

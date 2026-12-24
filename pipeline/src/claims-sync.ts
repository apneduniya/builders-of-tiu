// Hourly (scripts/claims.sh): read the site's claim database, finish LeetCode checks the site couldn't
// reach LeetCode for, and write data/private/claims.json for the build. Prints "changed", "retry" or "same".
// Uses the wrangler CLI with the account token from ~/.secrets/agent.env; nothing here is public.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod } from "node:fs/promises";
import { claimMessage, type ClaimRow, ClaimsFile, joinedRows, type JoinRow, unfetched } from "./claims";
import { joinedFile, type PersonRaw } from "./fetch";
import { paths, readJson, writeJson } from "./lib/paths";
import { fetchLeetCodeSummary } from "./sources/leetcode";

const DB = "builders-of-tiu";
const WEB = new URL("../../web/", import.meta.url).pathname;
// Values we put into SQL are checked against these first (wrangler's --command has no parameters)
const NODE_ID = /^[A-Za-z0-9_=-]{1,100}$/;
const HANDLE = /^[A-Za-z0-9_-]{1,40}$/;
const CODE = /^tiu-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

async function sql<T>(command: string): Promise<T[]> {
  const p = Bun.spawn(["bunx", "wrangler", "d1", "execute", DB, "--remote", "--json", "--command", command], { cwd: WEB, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (code !== 0) throw new Error(`d1: ${(err.trim() || out.trim()).split("\n").slice(-4).join(" ")}`);
  const parsed = JSON.parse(out) as { results: T[]; success: boolean }[];
  if (!parsed[0]?.success) throw new Error("d1: query failed");
  return parsed[0].results;
}

type Challenge = { github_id: string; handle: string; code: string; expires_at: number };

/** Codes queued because LeetCode blocked the site: check them from here and record the result. */
export async function finishQueued(now = Date.now()): Promise<number> {
  const queued = await sql<Challenge>(`SELECT github_id, handle, code, expires_at FROM lc_challenges WHERE queued = 1 AND expires_at > ${Math.floor(now / 1000)}`);
  let verified = 0;
  for (const c of queued) {
    if (!NODE_ID.test(c.github_id) || !HANDLE.test(c.handle) || !CODE.test(c.code)) continue;
    const summary = await fetchLeetCodeSummary(c.handle).catch(() => undefined);
    if (summary === undefined || summary === null || !summary.includes(c.code)) continue;
    const taken = await sql<{ n: number }>(`SELECT count(*) AS n FROM claims WHERE lower(leetcode) = lower('${c.handle}') AND leetcode_verified_at IS NOT NULL AND github_id != '${c.github_id}'`);
    if (taken[0]?.n) continue;
    const at = new Date(now).toISOString();
    await sql(`UPDATE claims SET leetcode = '${c.handle}', leetcode_verified_at = '${at}', updated_at = '${at}' WHERE github_id = '${c.github_id}'`);
    await sql(`DELETE FROM lc_challenges WHERE github_id = '${c.github_id}'`);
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

async function main() {
  await finishQueued();
  const file = await exportClaims();
  const prevFile = Bun.file(paths.claims);
  const prev = (await prevFile.exists()) ? ClaimsFile.parse(await prevFile.json()) : null;
  const changed = !prev || digest(prev) !== digest(file);
  // people whose verified LeetCode we haven't fetched yet: the job refreshes just them
  const fresh = file.claims.filter((c) => c.leetcode_verified_at && !prev?.claims.some((p) => p.github_id === c.github_id && p.leetcode === c.leetcode && p.leetcode_verified_at));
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
  const only = [...new Set([...(waiting ?? []), ...[...fresh, ...picked, ...joined].map((r) => r.login.toLowerCase()), ...missing])];
  if (changed || waiting) await writeJson(paths.claimsPending, only);
  await Bun.write(paths.claims, JSON.stringify(file, null, 1));
  await chmod(paths.claims, 0o600);
  console.log(`claims: ${file.claims.length}, join requests: ${file.joins.filter((j) => j.status === "pending").length} pending`);
  console.log(`only=${only.join(",")}`);
  // nobody checks joiners first (ADR 0012), so Adarsh hears about every claim; the hourly and the daily job both come through here
  const text = claimMessage(prev, file, (login) => existsSync(joinedFile(login)));
  if (text) {
    try {
      await Bun.spawn(["notify", text], { stdout: "ignore", stderr: "ignore" }).exited;
    } catch {
      console.error("couldn't tell Adarsh who claimed"); // no notify here; review.md has them too
    }
  }
  // "retry": nothing new but people still to fetch, so there is something to publish only if that works
  console.log(changed || waiting ? "changed" : missing.length ? "retry" : "same");
}

if (import.meta.main) await main();

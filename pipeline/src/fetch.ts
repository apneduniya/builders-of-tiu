// Step 2: fetch GitHub + LeetCode data for every candidate, find cross-platform links, cache privately.
import type { Candidate } from "./discover";
import { findLeetCodeUsernames, findLinkedIn } from "./link";
import { paths, readJson, writeJson } from "./lib/paths";
import {
  type Activity,
  fetchActivity,
  fetchMergedOutsidePRs,
  fetchProfileReadme,
  fetchUser,
  NotFound,
  type GitHubUser,
  type PullRequest,
} from "./sources/github";
import { fetchLeetCode, type LeetCodeData } from "./sources/leetcode";

export type LcEntry = { username: string; foundIn: "readme" | "bio" | "website" | "seed" | "manual" | "guess"; data: LeetCodeData | null; fetchedAt: string };
export type PersonRaw = {
  key: string;
  sources: string[];
  github?: { user: GitHubUser; prs: PullRequest[]; prTotal: number; activity?: Activity; readme?: string; readmeLinks: { leetcode: string[]; linkedin: string[] }; fetchedAt: string };
  githubMissing?: string;
  leetcode: LcEntry[];
};

const FRESH_MS = 20 * 3_600_000;
const fresh = (iso?: string) => !!iso && Date.now() - Date.parse(iso) < FRESH_MS;

async function main() {
  const cands = await readJson<Candidate[]>(paths.candidates, []);
  const prev = new Map((await readJson<PersonRaw[]>(paths.people, [])).map((p) => [p.key, p]));
  const out: PersonRaw[] = [];
  let i = 0;
  let lcFailures = 0;

  for (const c of cands) {
    i++;
    const key = c.github ? c.github.toLowerCase() : `lc:${c.leetcode![0]!.toLowerCase()}`;
    const p: PersonRaw = prev.get(key) ?? { key, sources: [], leetcode: [] };
    p.sources = c.sources;

    // v0.4 needs each repo's own last-commit date; cached users from before it get just the user query again
    const noOwnDates = !!p.github && p.github.user.repositories.nodes.some((r) => r.defaultBranchRef?.target?.history && !r.defaultBranchRef.target.history.nodes);
    if (c.github && fresh(p.github?.fetchedAt) && p.github?.activity && noOwnDates) {
      try {
        p.github!.user = await fetchUser(c.github);
      } catch (e) {
        console.error(`github ${c.github}: ${(e as Error).message}`);
      }
    } else if (c.github && (!fresh(p.github?.fetchedAt) || !p.github?.activity)) {
      try {
        const user = await fetchUser(c.github);
        const { prs, total } = await fetchMergedOutsidePRs(user.login);
        const readme = await fetchProfileReadme(user.login);
        const activity = await fetchActivity(user).catch((e) => {
          console.error(`activity ${user.login}: ${(e as Error).message}`);
          return undefined;
        });
        const text = [user.bio, user.websiteUrl, readme, ...user.socialAccounts.nodes.map((s) => s.url)].join("\n");
        p.github = {
          user,
          prs,
          prTotal: total,
          activity,
          readme: readme.slice(0, 4_000),
          readmeLinks: { leetcode: findLeetCodeUsernames(text), linkedin: findLinkedIn(text) },
          fetchedAt: new Date().toISOString(),
        };
        delete p.githubMissing;
      } catch (e) {
        if (e instanceof NotFound) p.githubMissing = "not found";
        else console.error(`github ${c.github}: ${(e as Error).message}`);
      }
    }

    // LeetCode usernames: from GitHub links first (stronger evidence), then seeds
    const wanted = new Map<string, LcEntry["foundIn"]>();
    for (const u of p.github?.readmeLinks.leetcode ?? []) wanted.set(u.toLowerCase(), "readme");
    for (const u of c.leetcode ?? []) if (!wanted.has(u.toLowerCase())) wanted.set(u.toLowerCase(), "seed");
    // No LeetCode found anywhere: try the same username as GitHub (accepted only if it links back, see link.ts)
    const ghLogin = p.github?.user.login.toLowerCase();
    if (ghLogin && wanted.size === 0) wanted.set(ghLogin, "guess");
    const lc: LcEntry[] = [];
    for (const [u, foundIn] of wanted) {
      const old = p.leetcode.find((x) => x.username.toLowerCase() === u);
      const guessTtl = foundIn === "guess" && old && Date.now() - Date.parse(old.fetchedAt) < 7 * 86_400_000;
      if (old && (fresh(old.fetchedAt) || guessTtl)) {
        lc.push({ ...old, foundIn });
        continue;
      }
      if (lcFailures >= 5) {
        if (old) lc.push(old);
        continue; // LeetCode looks blocked: keep going GitHub-only
      }
      try {
        lc.push({ username: u, foundIn, data: await fetchLeetCode(u), fetchedAt: new Date().toISOString() });
        lcFailures = 0;
      } catch (e) {
        lcFailures++;
        console.error(`leetcode ${u}: ${(e as Error).message}`);
        if (old) lc.push(old);
      }
    }
    p.leetcode = lc;
    out.push(p);
    if (i % 10 === 0) {
      console.log(`${i}/${cands.length}`);
      await writeJson(paths.people, out.concat([...prev.values()].filter((x) => !out.some((o) => o.key === x.key))));
    }
  }
  await writeJson(paths.people, out);
  console.log(`fetched ${out.length} people`);
}

if (import.meta.main) await main();

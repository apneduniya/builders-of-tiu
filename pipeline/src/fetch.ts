// Step 2: fetch GitHub + LeetCode data for every candidate, find cross-platform links, cache privately.
import { join } from "node:path";
import type { Candidate } from "./discover";
import { type Claim, findLeetCodeUsernames, findLinkedIn } from "./link";
import { decide, notTheirs, onePerAccount, readClaims } from "./build";
import { joinedRows } from "./claims";
import { readPins } from "./claims-shared";
import { paths, readJson, writeJson } from "./lib/paths";
import { pool } from "./lib/pool";
import { missed, ShortFetches } from "./short";
import {
  type Activity,
  fetchActivity,
  fetchMergedOutsidePRs,
  fetchProfileReadme,
  fetchUser,
  openUser,
  NotFound,
  type GitHubUser,
  type PullRequest,
  fetchRepos,
  checkKept,
  LastFetch,
  reopenUser,
  type Repo,
} from "./sources/github";
import { fetchLeetCode, type LeetCodeData } from "./sources/leetcode";

export type LcEntry = { username: string; foundIn: "readme" | "bio" | "website" | "seed" | "manual" | "guess"; data: LeetCodeData | null; fetchedAt: string };
export type PersonRaw = {
  key: string;
  sources: string[];
  github?: { user: GitHubUser; prs: PullRequest[]; prTotal: number; activity?: Activity; /** picked repos not in `user` */ pinned?: Repo[]; readme?: string; readmeLinks: { leetcode: string[]; linkedin: string[] }; fetchedAt: string; /** when everything was last asked for, not only what moved (missing before 28 Dec 2026) */ fullAt?: string };
  githubMissing?: string;
  leetcode: LcEntry[];
  /** what said they are at TIU, kept from when their profile still did (stillTiu) */
  tiuWas?: Claim;
};

/** SETTING=1: they changed a setting (watch.ts), which GitHub knows nothing about, so what we have from it does whatever its age. */
const SETTING = process.env.SETTING === "1";
/** FETCH_ALL asks about everyone, whenever they were last fetched: the watcher sets it for the few it knows have changed.
 *  Without it, a fetch run by hand skips whoever was fetched in the last 4 hours. */
const ALL = process.env.FETCH_ALL === "1";
const FRESH_MS = 4 * 3_600_000;
/** People fetched at once, about four questions each. GitHub locks us out for 5 minutes when we ask for too much in one minute: a
 *  few who changed go 4 at a time, everyone at once by hand is better with AT_ONCE=2. */
const AT_ONCE = Number(process.env.AT_ONCE) || 4;
/** MOVED=key1,key2: a look saw these change (watch.ts), so of them only what changed is asked for. Everyone else, and a fetch by hand, in full. */
const MOVED = new Set((process.env.MOVED ?? "").toLowerCase().split(",").filter(Boolean));
/** The watcher asks for everything about everyone within about 7 hours. If it didn't get to someone, their next push does. */
const FULL_MS = 24 * 3_600_000;
const fresh = (iso?: string) => !ALL && !!iso && Date.now() - Date.parse(iso) < FRESH_MS;

const keyOf = (c: Candidate) => (c.github ? c.github.toLowerCase() : `lc:${c.leetcode![0]!.toLowerCase()}`);

/**
 * People we have whom no source names any more: they took TIU out of their bio, or GitHub's search left them out. They stay on
 * the board, so they are asked about like everyone else. Not an old name of someone we also have.
 */
export function stillHere(people: PersonRaw[], named: Set<string>): Candidate[] {
  return onePerAccount(people)
    .filter((p) => !named.has(p.key) && (p.github || p.key.startsWith("lc:")))
    .map((p) => ({
      ...(p.github ? { github: p.github.user.login } : {}),
      leetcode: p.github ? p.leetcode.filter((l) => l.foundIn === "seed").map((l) => l.username) : [p.key.slice(3)],
      sources: p.sources,
    }));
}

/**
 * Taking TIU out of a profile doesn't take someone off the board: that is done by hand (ADR 0002). So what their profile said is
 * kept once it stops saying it. Not when the name now belongs to another account, or the LeetCode account that said it isn't theirs.
 */
export function stillTiu(before: PersonRaw, now: PersonRaw): Claim | undefined {
  if (before.github?.user.id !== now.github?.user.id) return undefined;
  const own = (p: PersonRaw) => decide({ ...p, sources: [], tiuWas: undefined }, {});
  if (own(now).tiu) return undefined;
  const was = own(before);
  const theirs = !was.tiu?.evidence.startsWith("LeetCode") || own(now).lc?.entry.username === was.lc?.entry.username;
  return (theirs && was.tiu) || before.tiuWas;
}

/** The last fetch, if a new one can build on it. */
function lastFetch(g: PersonRaw["github"], now = Date.now()): LastFetch | undefined {
  const age = now - Date.parse(g?.fullAt ?? "");
  if (!(age >= 0 && age < FULL_MS)) return undefined;
  return LastFetch.safeParse(g).success ? (g as LastFetch) : undefined;
}

/**
 * Everything we ask GitHub about one person. Throws when GitHub doesn't answer, NotFound when the account is gone.
 * With `last`, what we have of them, the result is the same but only the repos that moved are read again. What a push doesn't
 * show (another default branch, a commit that became theirs later) waits for the next fetch without it.
 * `known`, what we have of them too, stands in for a README that can't be read.
 */
export async function fetchGitHub(login: string, last?: PersonRaw["github"], known = last): Promise<NonNullable<PersonRaw["github"]>> {
  // nothing here waits for what it doesn't need: a big account takes GitHub a while in every one of these
  const merged = fetchMergedOutsidePRs(login);
  merged.catch(() => {}); // thrown below, unless the account is gone: then that is what went wrong
  const was = lastFetch(last);
  let early: Promise<Activity> | undefined;
  let again: Awaited<ReturnType<typeof reopenUser>> = null;
  if (was) {
    // their id is known, so their days don't wait for the list of repos
    const opening = reopenUser(login, was);
    const repos = opening.then((o) => o?.user ?? was.user);
    early = fetchActivity(was.user, Date.now(), was, repos);
    for (const p of [repos, early]) p.catch(() => {}); // thrown by what is awaited here and below
    again = await opening;
  }
  const { user: listed, counted } = again ?? (await openUser(login));
  const [user, { prs, total }, read, activity] = await Promise.all([
    counted,
    merged,
    fetchProfileReadme(listed.login),
    ((again && early) ?? fetchActivity(listed)).catch((e) => {
      console.error(`activity ${listed.login}: ${(e as Error).message}`);
      return undefined;
    }),
  ]);
  // not from an account that had their username before
  const had = read === null && known?.user.id === user.id ? known : undefined;
  if (read === null) console.error(`readme ${listed.login}: couldn't be read${had ? ", kept as it was" : ""}`);
  const readme = read ?? had?.readme ?? "";
  const text = [user.bio, user.websiteUrl, readme, ...user.socialAccounts.nodes.map((s) => s.url)].join("\n");
  const fetchedAt = new Date().toISOString();
  return {
    user,
    prs,
    prTotal: total,
    activity,
    readme: readme.slice(0, 4_000),
    // only the start of a README is kept, so its links are kept too
    readmeLinks: {
      leetcode: [...new Set([...(had?.readmeLinks.leetcode ?? []), ...findLeetCodeUsernames(text)])],
      linkedin: [...new Set([...(had?.readmeLinks.linkedin ?? []), ...findLinkedIn(text)])],
    },
    fetchedAt,
    fullAt: again ? last!.fullAt : fetchedAt,
  };
}

/** Everything was asked for, nothing kept from an earlier fetch. */
const isFull = (g: PersonRaw["github"]) => g?.fullAt === g?.fetchedAt;

/** One person, for the watcher. `moved`: only what moved is asked for, as long as that is right (short.ts). */
export async function fetchChecked(login: string, key: string, last: PersonRaw["github"], moved: boolean, short: ShortFetches): Promise<NonNullable<PersonRaw["github"]>> {
  const got = await fetchGitHub(login, moved && short.allowed(key) ? last : undefined, last);
  if (isFull(got)) {
    const was = isFull(last) ? undefined : lastFetch(last);
    if (was && got.activity) short.found(key, checkKept(was, got as LastFetch), false);
    return got;
  }
  if (!short.due(key)) return got;
  let best = got;
  const check = async () => {
    const full = await fetchGitHub(login, undefined, last);
    if (full.activity) best = full;
    if (!full.activity || !got.activity) throw new Error("no days of work");
    if (!missed(got as LastFetch, full as LastFetch).length) return [];
    await Bun.sleep(short.lag);
    return missed(got as LastFetch, full as LastFetch, (await fetchGitHub(login, last)) as LastFetch);
  };
  const tooLong = Bun.sleep(short.patience).then(() => Promise.reject(new Error("took too long")));
  await Promise.race([check(), tooLong]).then(
    (wrong) => short.found(key, wrong, true),
    (e) => short.failed(key, e instanceof NotFound ? "the account is gone" : (e as Error).message),
  );
  return best;
}

/** Where instant.ts leaves the data of someone who just joined, so the next publish doesn't have to ask again. */
export const joinedFile = (login: string) => join(paths.joined, `${login.toLowerCase().replace(/[^a-z0-9-]/g, "-")}.json`);
const JUST_MS = 6 * 3_600_000;

async function main() {
  const all = await readJson<Candidate[]>(paths.candidates, []);
  const prev = new Map((await readJson<PersonRaw[]>(paths.people, [])).map((p) => [p.key, p]));
  // LeetCode accounts their owners verified on the site count as confirmed links (claims.ts)
  const claimsFile = await readClaims();
  const verifiedLc = new Map<string, string>();
  const pins = new Map<string, string[]>(); // GitHub node id -> repos picked for the profile
  for (const c of claimsFile?.claims ?? []) {
    pins.set(c.github_id, readPins(c.pins));
    if (!c.leetcode || !c.leetcode_verified_at) continue;
    const key = [...prev.values()].find((p) => p.github?.user.id === c.github_id)?.key ?? c.login.toLowerCase();
    verifiedLc.set(key, c.leetcode.toLowerCase());
  }
  const joinedAt = new Map(joinedRows(claimsFile).map((j) => [j.github_id, j.created_at]));
  // joined on the site since the last discover: the watcher fetches them before the daily search lists them as candidates
  const known = new Set(all.map(keyOf));
  for (const j of joinedRows(claimsFile)) if (!known.has(j.login.toLowerCase())) all.push({ github: j.login, sources: ["joined"] });
  all.push(...stillHere([...prev.values()], new Set(all.map(keyOf))));
  // ONLY=key1,key2 refreshes just those people; everyone else is carried over as cached
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean)) : null;
  const cands = only ? all.filter((c) => only.has(keyOf(c))) : all;
  const done = new Map<string, PersonRaw>();
  const short = await ShortFetches.load();
  let lcFailures = 0;
  // in candidate order, whoever finished first; then everyone not reached yet, as they were
  const fetched = () => cands.flatMap((c) => done.get(keyOf(c)) ?? []);
  const soFar = () => [...fetched(), ...[...prev.values()].filter((p) => !done.has(p.key))];

  await pool(cands, AT_ONCE, async (c) => {
    const key = keyOf(c);
    const p: PersonRaw = prev.get(key) ?? { key, sources: [], leetcode: [] };
    const before = { ...p, github: p.github && { ...p.github } };
    p.sources = c.sources;

    // v0.4 needs each repo's own last-commit date; cached users from before it get just the user query again
    const noOwnDates = !!p.github && p.github.user.repositories.nodes.some((r) => r.defaultBranchRef?.target?.history && !r.defaultBranchRef.target.history.nodes);
    if (c.github && fresh(p.github?.fetchedAt) && p.github?.activity && noOwnDates) {
      try {
        p.github!.user = await fetchUser(c.github);
      } catch (e) {
        console.error(`github ${c.github}: ${(e as Error).message}`);
      }
    } else if (SETTING && p.github?.activity && (joinedAt.get(p.github.user.id) ?? "") <= p.github.fetchedAt) {
      // kept, and `fetchedAt` with it, so their turn for a full fetch comes as it would have. Not for someone who joined since
      // then: we may know them from the search, but they are waiting to see themselves as they are now.
    } else if (c.github && (!fresh(p.github?.fetchedAt) || !p.github?.activity)) {
      try {
        const saved = only ? await readJson<PersonRaw["github"] | null>(joinedFile(c.github), null) : null;
        // once we have it, being asked about them again means something changed since
        const newer = saved && Date.now() - Date.parse(saved.fetchedAt) < JUST_MS && saved.fetchedAt > (p.github?.fetchedAt ?? "");
        const last = p.github;
        p.github = newer ? saved : await fetchChecked(c.github, key, last, MOVED.has(key), short);
        // Their days couldn't be read: the ones we know stand, and without `fullAt` the next fetch asks for everything
        if (!p.github.activity && last?.activity && last.user.id === p.github.user.id) p.github = { ...p.github, activity: last.activity, fullAt: undefined };
        delete p.githubMissing;
      } catch (e) {
        if (e instanceof NotFound) p.githubMissing = "not found";
        else console.error(`github ${c.github}: ${(e as Error).message}`);
      }
    }

    if (p.github) {
      const u = p.github.user;
      const have = new Set(u.repositories.nodes.map((r) => r.name.toLowerCase()));
      const missing = (pins.get(u.id) ?? []).filter((n) => !have.has(n.toLowerCase()));
      if (missing.length) p.github.pinned = await fetchRepos(u.login, u.id, missing);
      else delete p.github.pinned;
    }

    // LeetCode usernames: from GitHub links first (stronger evidence), then seeds
    const wanted = new Map<string, LcEntry["foundIn"]>();
    const mine = verifiedLc.get(key);
    if (mine) wanted.set(mine, "manual");
    for (const u of p.github?.readmeLinks.leetcode ?? []) if (!wanted.has(u.toLowerCase())) wanted.set(u.toLowerCase(), "readme");
    for (const u of c.leetcode ?? []) if (!wanted.has(u.toLowerCase())) wanted.set(u.toLowerCase(), "seed");
    // No LeetCode found anywhere: try the same username as GitHub (accepted only if it links back, see link.ts)
    const ghLogin = p.github?.user.login.toLowerCase();
    if (ghLogin && wanted.size === 0) wanted.set(ghLogin, "guess");
    const lc: LcEntry[] = [];
    for (const [u, foundIn] of wanted) {
      const old = p.leetcode.find((x) => x.username.toLowerCase() === u);
      const guessTtl = foundIn === "guess" && old && notTheirs(p, old) && Date.now() - Date.parse(old.fetchedAt) < 7 * 86_400_000;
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
    p.tiuWas = stillTiu(before, p);
    done.set(key, p);
    if (done.size % 50 === 0) {
      console.log(`${done.size}/${cands.length}`);
      await writeJson(paths.people, soFar());
    }
  });
  // first: if this stops here, who it was wrong for is known. Without the file every short fetch is checked
  await short.save().catch((e) => console.log(`check: couldn't be written down (${(e as Error).message})`));
  for (const l of short.lines()) console.log(l);
  const out = fetched();
  if (only) {
    await writeJson(paths.people, [...prev.values()].map((p) => done.get(p.key) ?? p).concat(out.filter((o) => !prev.has(o.key))));
    console.log(`refreshed ${out.length} of ${all.length} people (ONLY)`);
    console.log(`got=${out.filter((p) => p.github).length}`);
    return;
  }
  await writeJson(paths.people, out);
  console.log(`fetched ${out.length} people`);
}

if (import.meta.main) {
  await main();
  process.exit(); // a check that took too long may still be waiting for GitHub
}

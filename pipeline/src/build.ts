// Step 3: decide who is publishable, score them, and write the public snapshot from an allow-list of fields.
import YAML from "yaml";
import { githubActive, leetcodeActive } from "./active";
import { applyClaims, type Claimed, ClaimsFile, joinLines } from "./claims";
import { type PrivateWork, privateWorkPath } from "./private-work";
import type { PersonRaw } from "./fetch";
import { atLeast, best, linkedInUrl, linkGitHubLeetCode, portfolioUrl, classFromText, tiuFromOrgs, tiuFromText, type Claim } from "./link";
import { paths, readJson, writeJson } from "./lib/paths";
import { piiIn } from "./pii";
import { type AvatarSource, syncAvatars } from "./avatars";
import { amongRanked, type DayRanks, type History, historyDir, movement, rankSeries, readHistory, rename, renamedIds, scrub, writeDay } from "./history";
import { LEVELS, type Level, type Person, Snapshot as SnapshotSchema, type Snapshot } from "./schema";
import { join } from "node:path";
import { syncFavicons } from "./favicons";
import { archiveFeed, buildFeed, type Feed } from "./feed";
import { type Account, removedAccounts, removedPaths, suppressedIds, withRenames } from "./removed";
import { captureState, readStates, scrubStates, type StateDay, stateDir, writeState } from "./feed-state";
import { bq, githubScore, leetcodeScore, levelKey, SCORING_VERSION } from "./score";
import { githubStats, topRepos, why } from "./stats";
import type { Entry } from "./submitted";

export type { Manual } from "./manual";
import type { Manual } from "./manual";

async function readYaml<T>(file: string, fallback: T): Promise<T> {
  const f = Bun.file(file);
  return (await f.exists()) ? ((YAML.parse(await f.text()) as T) ?? fallback) : fallback;
}

/** Whose LeetCode account this is, as far as we can tell. */
function lcClaim(p: PersonRaw, entry: PersonRaw["leetcode"][number], foundIn = entry.foundIn): Claim {
  const u = p.github?.user;
  if (!u) return { value: entry.username, confidence: p.key.startsWith("lc:") ? "high" : "low", evidence: "LeetCode-only profile" };
  const lc = entry.data!.user;
  return linkGitHubLeetCode({ ghLogin: u.login, ghName: u.name, ghLinkedIn: p.github!.readmeLinks.linkedin, foundIn, lcUsername: lc.username, lcGithubUrl: lc.githubUrl, lcLinkedinUrl: lc.linkedinUrl, lcRealName: lc.profile.realName });
}
/** Where we have this account from; a yes in manual.yaml goes before anything else. */
const foundIn = (p: PersonRaw, entry: PersonRaw["leetcode"][number], manual: Manual) => (manual.leetcode?.[p.key]?.toLowerCase() === entry.username.toLowerCase() ? "manual" : entry.foundIn);
/** An account we only guessed, which turned out to be someone else's as far as we can tell: not worth asking about often. */
export const notTheirs = (p: PersonRaw, entry: PersonRaw["leetcode"][number]) => entry.foundIn === "guess" && (!entry.data || !atLeast(lcClaim(p, entry).confidence, "medium"));

export function decide(p: PersonRaw, manual: Manual): { tiu: Claim | null; lc: { entry: PersonRaw["leetcode"][number]; claim: Claim } | null } {
  const u = p.github?.user;
  const claims: Claim[] = [];
  if (manual.confirm_tiu?.includes(p.key)) claims.push({ value: "TIU", confidence: "certain", evidence: "confirmed by hand" });
  // On a private seed list Adarsh checked and marked confirmed (ADR 0002)
  if (p.sources.some((s) => s.startsWith("confirmed:"))) claims.push({ value: "TIU", confidence: "high", evidence: "on a confirmed seed list" });
  if (u && manual.joined?.includes(u.id)) claims.push({ value: "TIU", confidence: "high", evidence: "connected GitHub and said so" });
  if (u) {
    for (const [field, text] of [["GitHub bio", u.bio], ["GitHub company", u.company], ["GitHub location", u.location]] as const) {
      const c = tiuFromText(text, field);
      if (c) claims.push(c);
    }
    const org = tiuFromOrgs(u.organizations.nodes.map((o) => o.login));
    if (org) claims.push(org);
  }
  // LeetCode link
  let lc: { entry: PersonRaw["leetcode"][number]; claim: Claim } | null = null;
  for (const entry of p.leetcode) {
    if (!entry.data) continue;
    const claim = lcClaim(p, entry, foundIn(p, entry, manual));
    const school = tiuFromText(entry.data.user.profile.school, "LeetCode school");
    if (school && atLeast(claim.confidence, "high")) claims.push(school);
    if (atLeast(claim.confidence, "high") && (!lc || claim.confidence === "certain")) lc = { entry, claim };
  }
  let tiu = best(claims) ?? p.tiuWas ?? null;
  if (manual.reject_tiu?.includes(p.key)) tiu = null;
  return { tiu, lc };
}

type Raw = { p: PersonRaw; row: Person; ghRaw: ReturnType<typeof githubScore> | null; lcRaw: ReturnType<typeof leetcodeScore> | null; created: number; active: { gh: boolean; lc: boolean } };

/**
 * How old the data is: the time by which nearly everyone listed had been fetched since. A republish of new code keeps
 * the old time, a few people refreshed on their own don't move it, and the few GitHub didn't
 * answer for don't hold it back.
 */
export function dataTime(fetched: (string | undefined)[], now: number): string {
  const times = fetched.flatMap((t) => (t ? [Date.parse(t)] : [])).sort((a, b) => a - b);
  return new Date(times[Math.floor(times.length * 0.05)] ?? now).toISOString();
}

/** The id a page has: a GitHub username, or `lc-` and a LeetCode one. */
const pageId = (name: string) => name.toLowerCase().replace(/[^a-z0-9-]/g, "-");

const emptyMove = { d7: null, d30: null, d365: null, isNew: false };

export function buildSnapshot(
  people: PersonRaw[],
  manual: Manual,
  suppress: string[],
  now = Date.now(),
  history: History = [],
  avatars: Set<string> = new Set(),
  claimed: Map<string, Claimed> = new Map(),
): { snapshot: Snapshot; ranks: DayRanks; avatarSources: AvatarSource[] } {
  const blocked = new Set(suppress.map((s) => s.toLowerCase()));
  const today = new Date(now).toISOString().slice(0, 10);
  const raws: Raw[] = [];
  const fetched: (string | undefined)[] = [];
  const avatarSources: AvatarSource[] = [];
  let leftOut = 0;
  for (const p of people) {
    const { tiu, lc } = decide(p, manual);
    if (!tiu || !atLeast(tiu.confidence, "high")) continue;
    const u = p.github?.user ?? null;
    const lcData = lc?.entry.data ?? null;
    const lcUser = lcData?.user ?? null;
    const ids = [p.key, u?.login, lcUser?.username].filter(Boolean).map((s) => s!.toLowerCase());
    if (ids.some((id) => blocked.has(id) || blocked.has(`lc:${id}`))) continue;

    const gh = u ? githubScore(u, p.github!.prs, now, p.github!.activity) : null;
    const lcs = lcData ? leetcodeScore(lcData, now) : null;
    if (!gh && !lcs) continue;
    fetched.push(p.github?.fetchedAt ?? lc?.entry.fetchedAt);
    const classOf = manual.class_of?.[p.key] ?? (u ? classFromText([u.bio, u.company, p.github!.readme]).classOf : null);
    // LinkedIn only when it comes from the person's own profile (GitHub social accounts / README / LeetCode)
    const li =
      u?.socialAccounts.nodes.find((s) => s.provider === "LINKEDIN")?.url ??
      (p.github?.readmeLinks.linkedin[0] ? linkedInUrl(p.github.readmeLinks.linkedin[0]) : null) ??
      (lcUser?.linkedinUrl && /linkedin\.com\/in\//.test(lcUser.linkedinUrl) ? lcUser.linkedinUrl : null);
    const claim = u ? claimed.get(u.id) : undefined;
    const id = pageId(u?.login ?? `lc-${lcUser!.username}`);
    const n = (k: string) => lcData?.user.submitStatsGlobal.acSubmissionNum.find((x) => x.difficulty === k)?.count ?? 0;
    const lcDays = new Set((lcData?.recentAcTimestamps ?? []).filter((t) => now - t * 1000 < 30 * 86_400_000).map((t) => new Date(t * 1000).toISOString().slice(0, 10)));
    const shown = u && topRepos(u, 3, now, manual.pins?.[p.key], p.github!.pinned);
    const row: Person = {
      id,
      name: [u?.name, lcUser?.profile.realName, u?.login, lcUser?.username].map((s) => safe(s?.trim())).find(Boolean) ?? "",
      github: u?.login ?? null,
      ghId: u?.id ?? null,
      claimed: !!claim,
      ...(claim?.elsewhere ? { elsewhere: true as const } : {}),
      leetcode: lcUser?.username ?? null,
      linkedin: safe(claim?.linkedin) ?? safe(li),
      website: safe(portfolioUrl(u?.websiteUrl)),
      avatar: avatars.has(id),
      year: manual.year?.[p.key] ?? null,
      dept: manual.dept?.[p.key] ?? null,
      classOf,
      gh: gh && u
        ? {
            score: gh.total, bq: bq(gh.total), level: levelKey(gh.total), rank: null, parts: gh.parts, flags: gh.flags,
            move: emptyMove, history: [], why: why(gh.parts), whyRow: why(gh.parts, ["outside", "projects"]),
            stats: githubStats(u, p.github!.prs, now),
            repos: shown!.repos.map(safeText).filter((r) => !piiIn(r)),
            ...(shown!.pinned ? { pinned: true as const } : {}),
          }
        : null,
      lc: lcs && lcData
        ? {
            score: lcs.total, bq: bq(lcs.total), level: levelKey(lcs.total), rank: null, parts: lcs.parts, flags: lcs.flags,
            move: emptyMove, history: [], why: why(lcs.parts), whyRow: why(lcs.parts, ["solved", "rating"]),
            solved: { easy: n("Easy"), medium: n("Medium"), hard: n("Hard"), total: n("All") || n("Easy") + n("Medium") + n("Hard") },
            rating: lcData.contest && lcData.contest.attendedContestsCount > 0 ? Math.round(lcData.contest.rating) : null,
            contests: lcData.contest?.attendedContestsCount ?? 0,
            topPercent: lcData.contest?.topPercentage ?? null,
            activeDays30: lcDays.size,
          }
        : null,
    };
    // what is left is a username, and nobody can be listed without theirs
    if (piiIn(row)) {
      leftOut++;
      continue;
    }
    avatarSources.push({
      id,
      urls: [u ? `https://avatars.githubusercontent.com/${u.login}?s=512` : null, lcUser?.profile.userAvatar ?? null].filter(Boolean) as string[],
    });
    raws.push({ p, row, ghRaw: gh, lcRaw: lcs, created: u ? Date.parse(u.createdAt) : now, active: { gh: !!p.github && githubActive(p.github, now), lc: !!lcData && leetcodeActive(lcData, now) } });
  }

  if (leftOut) console.log(`snapshot: left out ${leftOut} whose username looks like a phone number or an email address`);

  // Ranks per board, among people active on it (active.ts); the rest are resting, with no rank. Ties: the board's tiebreak part, then the older account.
  const partOf = (b: { parts: { key: string; points: number }[] } | null, key: string) => b?.parts.find((x) => x.key === key)?.points ?? 0;
  const assign = (board: "gh" | "lc", tieKey: string) => {
    raws
      .filter((r) => r.row[board] && r.active[board])
      .sort((a, b) => b.row[board]!.score - a.row[board]!.score || partOf(b.row[board], tieKey) - partOf(a.row[board], tieKey) || a.created - b.created)
      .forEach((r, i) => (r.row[board]!.rank = i + 1));
  };
  assign("gh", "outside");
  assign("lc", "rating");

  const ranks: DayRanks = {};
  for (const { row } of raws) ranks[row.id] = [row.gh?.rank ?? null, row.lc?.rank ?? null];
  const past = amongRanked(history, ranks);
  for (const { row } of raws) {
    if (row.gh) {
      row.gh.move = movement(past, today, row.id, 0, row.gh.rank);
      row.gh.history = rankSeries(past, today, row.id, 0, row.gh.rank);
    }
    if (row.lc) {
      row.lc.move = movement(past, today, row.id, 1, row.lc.rank);
      row.lc.history = rankSeries(past, today, row.id, 1, row.lc.rank);
    }
  }

  const rows = raws.map((r) => r.row);
  rows.sort((a, b) => (a.gh?.rank ?? 1e9) - (b.gh?.rank ?? 1e9) || (a.lc?.rank ?? 1e9) - (b.lc?.rank ?? 1e9) || a.name.localeCompare(b.name));
  const countLevels = (board: "gh" | "lc") => {
    const c = Object.fromEntries(LEVELS.map((l) => [l, 0])) as Record<Level, number>;
    for (const r of rows) if (r[board]?.rank != null) c[r[board]!.level]++;
    return c;
  };
  const weeks = 12;
  const weeklyContrib = Array.from({ length: weeks }, (_, w) => rows.reduce((s, r) => s + (r.gh?.stats.weekly[52 - weeks + w] ?? 0), 0));
  const weeklyActive = Array.from({ length: weeks }, (_, w) => rows.filter((r) => (r.gh?.stats.weekly[52 - weeks + w] ?? 0) > 0).length);
  const oldest = history[0]?.date;
  const snapshot: Snapshot = {
    schema: 2,
    scoringVersion: SCORING_VERSION,
    generatedAt: new Date(now).toISOString(),
    dataAt: dataTime(fetched, now),
    college: "Techno India University",
    board: {
      counts: {
        listed: rows.length,
        rankedGithub: rows.filter((r) => r.gh?.rank != null).length,
        rankedLeetcode: rows.filter((r) => r.lc?.rank != null).length,
      },
      levels: { github: countLevels("gh"), leetcode: countLevels("lc") },
      totals: {
        outsidePRs: rows.reduce((s, r) => s + (r.gh?.stats.outsidePRs ?? 0), 0),
        contributions: rows.reduce((s, r) => s + (r.gh?.stats.contributions ?? 0), 0),
        solved: rows.reduce((s, r) => s + (r.lc?.solved.total ?? 0), 0),
        activeThisWeek: rows.filter((r) => (r.gh?.stats.daily.slice(-7).some((c) => c > 0) ?? false)).length,
      },
      weekly: { contributions: weeklyContrib, activePeople: weeklyActive },
      hasHistory: !!oldest && Date.parse(today) - Date.parse(oldest) >= 7 * 86_400_000,
    },
    people: rows,
  };
  // what comes back holds the fields of schema.ts and nothing else: one that isn't on that list never leaves the server
  const out = SnapshotSchema.parse(snapshot);
  assertNoPII(out);
  return { snapshot: out, ranks, avatarSources };
}

// Fails the build if anything that looks like private data made it into a public file.
export function assertNoPII(value: unknown, file = "public snapshot") {
  const hit = piiIn(value);
  if (hit) throw new Error(`${file} contains a ${hit}`);
}

/**
 * What people write about themselves and their repos is theirs to write, and an email address in it would stop the build for
 * everyone: leave that part out.
 */
const safe = (s: string | null | undefined): string | null => (s && !piiIn(s) ? s : null);
function safeText<T extends { description: string | null; homepage: string | null }>(r: T): T {
  return { ...r, description: safe(r.description), homepage: safe(r.homepage) };
}

/** The activity feed, minus any single event that looks like it carries private data (titles are other people's text). */
export function publicFeed(people: PersonRaw[], snap: Snapshot, claims: ClaimsFile | null, now = Date.now(), days: StateDay[] = [], last: Feed | null = null): Feed {
  const feed = buildFeed(people, snap, claims, now, days, last);
  const dropped = feed.events.filter((e) => piiIn(e));
  if (dropped.length) console.log(`feed: dropped ${dropped.length} event(s) that looked like they held private data`);
  const out = { ...feed, events: feed.events.filter((e) => !piiIn(e)) };
  assertNoPII(out, "activity feed");
  return out;
}

/**
 * Everyone we have data for, each GitHub account once. Someone who changed their username is found again under the new one
 * while their old entry stays: the newest fetch is who they are now, and how the old one was found still counts.
 */
export function onePerAccount(people: PersonRaw[]): PersonRaw[] {
  const latest = new Map<string, PersonRaw>();
  for (const p of people) {
    const id = p.github?.user.id;
    if (!id) continue;
    const other = latest.get(id);
    if (!other) {
      latest.set(id, p);
      continue;
    }
    const now = p.github!.fetchedAt > other.github!.fetchedAt ? p : other;
    latest.set(id, { ...now, sources: [...new Set([...now.sources, ...p.sources, ...other.sources])] });
  }
  return people.flatMap((p) => {
    const one = p.github ? latest.get(p.github.user.id)! : p;
    return one.key === p.key ? one : [];
  });
}
export const readPeople = async () => onePerAccount(await readJson<PersonRaw[]>(paths.people, []));

/** Who Adarsh took off by hand: `hand` as written, `lists` with the names those accounts go by now. */
export async function readRemovals(accounts: Account[]) {
  const hand = { manual: await readYaml<Manual>(paths.manual, {}), suppress: await readYaml<string[]>(paths.suppress, []) };
  const removed = removedAccounts(hand.manual, hand.suppress, accounts, await readJson<Record<string, string>>(paths.removedAccounts, {}));
  return { hand, removed, lists: withRenames(hand.manual, hand.suppress, accounts, removed) };
}
export const accountsOf = (people: PersonRaw[], claims: ClaimsFile | null): Account[] => [
  ...(claims?.claims ?? []).map((c) => ({ login: c.login, id: c.github_id })),
  ...people.flatMap((p) => (p.github ? [{ login: p.key, id: p.github.user.id }] : [])),
];

/** Marks who has a photo. Nothing else in a snapshot depends on that, so nobody is scored a second time for it. */
export function markPhotos(snapshot: Snapshot, avatars: Set<string>) {
  for (const p of snapshot.people) p.avatar = avatars.has(p.id);
}

async function main() {
  const everyone = await readJson<PersonRaw[]>(paths.people, []);
  const people = onePerAccount(everyone);
  const claimsFile = await readClaims();
  const loginOf = new Map(people.filter((p) => p.github).map((p) => [p.github!.user.id, p.key]));
  // from everyone, not one entry per account: a name on the lists may be the old one
  const { hand, removed, lists } = await readRemovals(accountsOf(everyone, claimsFile));
  await writeJson(paths.removedAccounts, removed);
  const applied = applyClaims(claimsFile, lists.manual, lists.suppress, loginOf);
  const { manual, suppress, claimed } = applied;
  // Tier 2: weeks of private commits verified through the GitHub App count 75% (ADR 0008)
  const privateWork = await readJson<PrivateWork>(privateWorkPath, {});
  for (const p of people) {
    const pw = p.github && claimed.has(p.github.user.id) ? privateWork[p.github.user.id] : undefined;
    if (pw && p.github?.activity) p.github.activity = { ...p.github.activity, verifiedPrivateWeeks: pw.weeks };
  }
  const hdir = historyDir(paths.root);
  const history = await readHistory(hdir);
  const last = await readJson<Snapshot | null>(paths.snapshot, null);
  const renamed = renamedIds(last?.people ?? [], new Map(people.flatMap((p) => (p.github ? [[p.github.user.id, pageId(p.github.user.login)]] : []))));
  await rename(hdir, history, renamed);
  // the projects they added go along too; claims-sync.ts writes this list, but only when something on the site changes
  const added = await readJson<Entry[]>(paths.submitted, []);
  if (added.some((e) => renamed.has(e.person))) await writeJson(paths.submitted, added.map((e) => ({ ...e, person: renamed.get(e.person) ?? e.person })));
  const now = Date.now();
  // this finds who is listed; avatars are synced for exactly those people, then marked in it
  const { snapshot, ranks, avatarSources } = buildSnapshot(people, manual, suppress, now, history, new Set(), claimed);
  const listed = new Set(snapshot.people.map((p) => p.id));
  // whoever is on the suppress list goes from every past day too
  const gone = suppressedIds(lists.suppress, listed);
  const sdir = stateDir(paths.root);
  const states = await readStates(sdir);
  await scrub(hdir, history, gone);
  await scrubStates(sdir, states, gone);
  const avatars = await syncAvatars(paths.avatars, avatarSources, now);
  markPhotos(snapshot, avatars);
  await writeJson(paths.snapshot, snapshot);
  await writeJson(paths.removed, removedPaths(hand.manual, hand.suppress, listed));
  // today's state joins the history before the feed compares days (feed-state.ts)
  const today: StateDay = { date: snapshot.generatedAt.slice(0, 10), state: captureState(snapshot, people) };
  await writeState(sdir, today.date, today.state);
  const prevFeed = await readJson<Feed | null>(paths.activity, null);
  const feed = publicFeed(people, snapshot, claimsFile, now, [...states.filter((d) => d.date !== today.date), today], prevFeed);
  const icons = await syncFavicons(paths.favicons, join(paths.cache, "favicon-none"), feed.events.flatMap((e) => (e.live ? [e.live] : [])), now);
  for (const e of feed.events) {
    if (!e.live) continue;
    const site = icons.get(new URL(e.live).host.toLowerCase());
    // a live link that doesn't load isn't "shipped": show it as a new project, without the dead link
    if (site && !site.up) Object.assign(e, { kind: "started", live: null, icon: null });
    else e.icon = site?.icon ?? null;
  }
  // a year of older events behind the feed, so shared event links keep working (feed.ts archiveFeed)
  feed.archive = archiveFeed(feed, prevFeed, people, snapshot, now);
  assertNoPII(feed, "activity feed");
  await writeJson(paths.activity, feed);
  await writeDay(hdir, snapshot.generatedAt.slice(0, 10), ranks);
  await writeReview(people, manual, joinLines(claimsFile));
  console.log(
    `snapshot v2: ${snapshot.people.length} listed of ${people.length} candidates (${snapshot.board.counts.rankedLeetcode} on LeetCode); avatars ${avatars.size}; history days ${history.length}; feed ${feed.events.length} events`,
  );
}

// Review list for Adarsh: possible LeetCode matches that need a yes
export async function readClaims(): Promise<ClaimsFile | null> {
  const f = Bun.file(paths.claims);
  return (await f.exists()) ? ClaimsFile.parse(await f.json()) : null;
}

async function writeReview(people: PersonRaw[], manual: Manual, extra: string[] = []) {
  const lines = ["# Needs a look (generated)", "", "## Possible LeetCode matches (same username + same name): add to manual.yaml `leetcode:` if right", ""];
  for (const p of people) {
    const u = p.github?.user;
    if (!u) continue;
    for (const e of p.leetcode) {
      if (!e.data) continue;
      const c = lcClaim(p, e, foundIn(p, e, manual));
      if (c.confidence === "medium") lines.push(`- ${p.key} → ${e.data.user.username} (${u.name ?? ""} / ${e.data.user.profile.realName ?? ""}; school: ${e.data.user.profile.school ?? "–"})`);
    }
  }
  lines.push(...extra);
  await Bun.write(paths.private + "/review.md", lines.join("\n") + "\n");
}

if (import.meta.main) await main();

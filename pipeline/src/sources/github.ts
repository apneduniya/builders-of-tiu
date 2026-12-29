// GitHub API client: GraphQL with retries; token from `gh auth token` so no secret lives in the repo.
import { z } from "zod";
import { join } from "node:path";
import { type CommitMeta, classifyRepo, extraDays, type RepoActivity, type Stargazer, validStarRate } from "../activity";
import { paths, readJson, writeJson } from "../lib/paths";
import { gate } from "../lib/pool";
import { countsFrom, LATE_DAYS, type Push, type PushLog } from "../pushes";

const UA = "tiu-leaderboard (https://boogles.dev)";
let token: string | null = null;

async function getToken() {
  if (token) return token;
  token = process.env.GITHUB_TOKEN ?? (await Bun.$`gh auth token`.text()).trim();
  return token;
}

const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** How long GitHub asks us to wait: `retry-after` for bursts, else until the hourly allowance resets. */
export function limitWait(h: Headers, now = Date.now()): number {
  const after = Number(h.get("retry-after")) * 1000;
  const reset = Number(h.get("x-ratelimit-reset")) * 1000 - now;
  return Math.max(5_000, Math.min(after || reset, 15 * 60_000));
}

/** `refused` is called each time GitHub turns this question away because we ask too much, before the wait it asks for. */
export async function gql<T>(query: string, variables: Record<string, unknown>, tries = 4, refused?: () => void): Promise<T> {
  for (let attempt = 0; attempt < tries; attempt++) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${await getToken()}`, "User-Agent": UA, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(60_000),
    }).catch(() => null);
    if (res?.ok) {
      // now and then GitHub answers a slow query with "null", or half a reply: ask again, like any other failure
      const body = (await res.json().catch(() => null)) as { data?: T; errors?: { message: string; type?: string }[] } | null;
      if (!body) {
        await sleep(2_000 * (attempt + 1));
        continue;
      }
      if (body.data && !body.errors?.length) return body.data;
      if (body.errors?.some((e) => e.type === "RATE_LIMITED")) {
        refused?.();
        await sleep(limitWait(res.headers));
        continue;
      }
      if (body.errors?.some((e) => e.type === "NOT_FOUND")) throw new NotFound(body.errors[0]!.message);
      // partial data is still usable; nothing but nulls beside an error is no answer, not "there is no such user"
      if (body.data && Object.values(body.data).some((v) => v !== null)) return body.data;
      throw new Error(body.errors?.map((e) => e.message).join("; ") ?? "GraphQL error");
    }
    if (res && (res.status === 403 || res.status === 429)) {
      refused?.();
      await sleep(limitWait(res.headers));
    } else {
      await sleep(2_000 * (attempt + 1));
    }
  }
  throw new Error("GitHub GraphQL failed after retries");
}

export class NotFound extends Error {}

export async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { Authorization: `bearer ${await getToken()}`, "User-Agent": UA, Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`GitHub REST ${res.status} ${path}`);
  return (res.status === 204 ? [] : await res.json()) as T; // 204: a list with nothing in it, as an empty repo's contributors
}

// ---- when GitHub got what (pushes.ts) ----
/** Asked for at once, by everyone being fetched together. */
const asking = gate(8);
/** Pages of 100 pushes. Enough for a year of anyone's own repo; in other people's busy ones a date further back is believed. */
const LOG_PAGES = { own: 20, other: 5 };
/** The score looks back a year. */
const LOG_DAYS = 380;
type LogEntry = { timestamp: string; activity_type: string; ref: string; before: string; after: string; actor: { login: string } | null };
type LoggedRepo = { nameWithOwner: string; createdAt: string; pushedAt: string | null; main?: string };

/** Every push GitHub wrote down for a repo, or those since `old`. Null when the repo is gone. Throws when GitHub doesn't answer. */
export async function fetchPushLog(r: LoggedRepo, login: string, now = Date.now(), old: PushLog | null = null): Promise<PushLog | null> {
  const me = login.toLowerCase();
  const from = now - LOG_DAYS * 86_400_000;
  const recent = (pushes: Push[]) => pushes.filter((p) => Date.parse(p.at) >= from);
  const pages = r.nameWithOwner.toLowerCase().startsWith(`${me}/`) ? LOG_PAGES.own : LOG_PAGES.other;
  const pushes: Push[] = [];
  const last = old?.pushes[0];
  let url: string | undefined = `https://api.github.com/repos/${r.nameWithOwner}/activity?per_page=100`;
  for (let page = 0, tries = 0; url && page < pages; ) {
    const res: Response | null = await fetch(url, {
      headers: { Authorization: `bearer ${await getToken()}`, "User-Agent": UA, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(30_000),
    }).catch(() => null);
    if (res && [404, 409, 451].includes(res.status)) return null;
    if (!res?.ok) {
      if (++tries >= 3) throw new Error(`push log ${res?.status ?? "no answer"}`);
      await sleep(res && (res.status === 403 || res.status === 429) ? limitWait(res.headers) : 2_000 * tries);
      continue;
    }
    page++;
    const entries = (await res.json()) as LogEntry[];
    for (const e of entries) {
      if (last && e.timestamp === last.at && e.after === last.after) return { pushes: [...pushes, ...recent(old!.pushes)], whole: old!.whole };
      if (e.activity_type === "branch_deletion") continue;
      const who = e.actor?.login.toLowerCase();
      const by = who === me || /merge/.test(e.activity_type) ? "own" : who?.endsWith("[bot]") ? "bot" : "other";
      pushes.push({ at: e.timestamp, by, before: e.before, after: e.after });
    }
    const first = entries.at(-1);
    url = res.headers.get("link")?.match(/<([^>]+)>; rel="next"/)?.[1];
    // nothing can have been there before the main branch was made, however old the repo is
    if (!url && first)
      return { pushes, whole: (/^0+$/.test(first.before) && !!r.main && first.ref === `refs/heads/${r.main}`) || Date.parse(first.timestamp) - Date.parse(r.createdAt) < 86_400_000 };
    if (first && Date.parse(first.timestamp) < from) break;
  }
  return { pushes, whole: false };
}

type KeptLogs = Record<string, { pushedAt: string; log: PushLog | null }>;

/** Someone's push logs, kept on disk: GitHub is only asked about a repo again after something new was pushed to it. */
async function pushLogs(login: string) {
  const file = join(paths.pushes, `${login.toLowerCase().replace(/[^a-z0-9-]/g, "-")}.json`);
  const kept = await readJson<KeptLogs>(file, {});
  let asked = false;
  /** Repos GitHub had no answer about this time. */
  const unsure = new Set<string>();
  return {
    unsure,
    /** The log of a repo, or null when nothing in it could tell us more than the last push does. */
    async of(r: LoggedRepo, dates: string[], now: number): Promise<PushLog | null> {
      if (!r.pushedAt) return null;
      const last = Date.parse(r.pushedAt);
      if (dates.every((d) => Date.parse(d) >= last - LATE_DAYS * 86_400_000 && Date.parse(d) <= last + 86_400_000)) return null;
      const old = kept[r.nameWithOwner];
      if (old?.pushedAt === r.pushedAt) return old.log;
      try {
        const log = await asking(() => fetchPushLog(r, login, now, old?.log));
        kept[r.nameWithOwner] = { pushedAt: r.pushedAt, log };
        asked = true;
        return log;
      } catch (e) {
        console.error(`activity ${login}: no push log for one repo (${(e as Error).message})`);
        unsure.add(r.nameWithOwner);
        // what was known still holds, and the last push is known too
        return old?.log ? { ...old.log, pushes: [{ at: r.pushedAt, by: "own", before: "", after: "" }, ...old.log.pushes] } : null;
      }
    },
    save: async () => (asked ? writeJson(file, kept) : undefined),
  };
}

// ---- user profile + repos ----
const RepoNode = z.object({
  name: z.string(),
  isFork: z.boolean(),
  isArchived: z.boolean(),
  isTemplate: z.boolean().optional(),
  stargazerCount: z.number(),
  forkCount: z.number(),
  createdAt: z.string(),
  pushedAt: z.string().nullable(),
  // the fetch token can see its owner's private repos; the feed shows public repos only (missing before 22 Dec 2026)
  isPrivate: z.boolean().optional(),
  homepageUrl: z.string().nullable(),
  diskUsage: z.number().nullable(),
  description: z.string().nullable(),
  primaryLanguage: z.object({ name: z.string() }).nullable(),
  languages: z.object({ edges: z.array(z.object({ size: z.number(), node: z.object({ name: z.string() }) })) }),
  defaultBranchRef: z
    .object({
      name: z.string().optional(), // since 28 Dec 2026, to know when it is another one (checkKept)
      target: z
        .object({
          history: z
            .object({ totalCount: z.number(), nodes: z.array(z.object({ committedDate: z.string() })).optional() })
            .optional(),
        })
        .nullable(),
    })
    .nullable(),
});
export type Repo = z.infer<typeof RepoNode>;

const PR = z.object({
  additions: z.number(),
  deletions: z.number(),
  title: z.string(),
  createdAt: z.string().optional(),
  // added for the activity feed (docs/specs/recent-activity.md); missing in data fetched before 22 Dec 2026
  mergedAt: z.string().nullable().optional(),
  url: z.string().optional(),
  mergedBy: z.object({ login: z.string() }).nullable().optional(),
  // the first 10 files it changed, to tell a README-only PR; missing in data fetched before 29 Dec 2026
  changedFiles: z.number().optional(),
  files: z.object({ nodes: z.array(z.object({ path: z.string() })) }).nullable().optional(),
  repository: z.object({
    nameWithOwner: z.string(),
    stargazerCount: z.number(),
    isPrivate: z.boolean().optional(),
    owner: z.object({ login: z.string(), createdAt: z.string().optional() }),
  }),
});
export type PullRequest = z.infer<typeof PR>;

export const GitHubUser = z.object({
  id: z.string(),
  login: z.string(),
  name: z.string().nullable(),
  bio: z.string().nullable(),
  company: z.string().nullable(),
  location: z.string().nullable(),
  websiteUrl: z.string().nullable(),
  createdAt: z.string(),
  followers: z.object({ totalCount: z.number() }),
  socialAccounts: z.object({ nodes: z.array(z.object({ provider: z.string(), url: z.string() })) }),
  repositories: z.object({ totalCount: z.number(), nodes: z.array(RepoNode) }),
  contributionsCollection: z.object({
    restrictedContributionsCount: z.number(),
    contributionCalendar: z.object({
      totalContributions: z.number(),
      weeks: z.array(z.object({ contributionDays: z.array(z.object({ contributionCount: z.number(), date: z.string() })) })),
    }),
  }),
  organizations: z.object({ nodes: z.array(z.object({ login: z.string() })) }),
});
export type GitHubUser = z.infer<typeof GitHubUser>;

const HISTORY = "defaultBranchRef{name target{... on Commit{history(author:{id:$id}, first:1){totalCount nodes{committedDate}}}}}";
const REPO = "name isFork isPrivate isArchived isTemplate stargazerCount forkCount createdAt pushedAt homepageUrl diskUsage description primaryLanguage{name}";
/** Two thirds of the time GitHub needs for a list of repos (28 Dec 2026: 3.5 s for 100 with them, 1.3 s without). */
const LANGUAGES = "languages(first:6){edges{size node{name}}}";
/** Public only: the fetch token can also see its owner's private repos, and nobody else's, so they must not score. */
const OWN = "ownerAffiliations:OWNER, privacy:PUBLIC";
const repoPage = (perRepo: string, after = "") =>
  `repositories(${OWN}, first:100, orderBy:{field:PUSHED_AT,direction:DESC}${after}){ totalCount pageInfo{hasNextPage endCursor} nodes{ ${REPO} ${perRepo} } }`;
const PROFILE = `id login name bio company location websiteUrl createdAt
  followers{totalCount}
  socialAccounts(first:10){nodes{provider url}}
  contributionsCollection{ restrictedContributionsCount contributionCalendar{ totalContributions weeks{contributionDays{contributionCount date}} } }
  organizations(first:20){nodes{login}}`;
const userQuery = (perRepo: string) => `query($l:String!,$id:ID!){ user(login:$l){
  ${PROFILE}
  ${repoPage(perRepo)}
}}`;

/** From this many repos on, one question for everything is too slow: GitHub gives up after 10 s. On 27 Dec 2026 it did for
 *  accounts with 71 and 97 repos and for every one with more than 100; with 60 or fewer it took 6 to 9 s. */
const MANY_REPOS = 60;
/** Commit counts asked for at once, by everyone being fetched together: GitHub locks us out when we ask for too much. */
const counting = gate(4);

type Listed = { id: string; name: string; createdAt: string; pushedAt: string | null; languages: Repo["languages"]; defaultBranchRef: unknown };
type Page = { totalCount: number; pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: Listed[] };

/** All of someone's repos, from the first page on. GitHub lists 100 at a time. By id, because a push while we read moves a
 *  repo from one page to another. */
async function allRepos(login: string, first: Page, perRepo: string): Promise<Listed[]> {
  const byId = new Map(first.nodes.map((r) => [r.id, r]));
  for (let page = first.pageInfo; page.hasNextPage; ) {
    const next = await gql<{ user: { repositories: Page } | null }>(`query($l:String!,$after:String!){ user(login:$l){ ${repoPage(perRepo, ", after:$after")} } }`, {
      l: login,
      after: page.endCursor,
    });
    if (!next.user) throw new NotFound(login);
    for (const r of next.user.repositories.nodes) byId.set(r.id, r);
    page = next.user.repositories.pageInfo;
  }
  return [...byId.values()];
}

/** Counts someone's commits in these repos, a few repos at a time. Null in one GitHub can't count. */
async function countCommits(login: string, id: string, repos: Listed[]): Promise<void> {
  const count = async (some: Listed[]): Promise<void> => {
    try {
      const q = `query($ids:[ID!]!,$id:ID!){ nodes(ids:$ids){ ... on Repository{ id ${HISTORY} } } }`;
      const d = await counting(() => gql<{ nodes: ({ id: string; defaultBranchRef: unknown } | null)[] }>(q, { ids: some.map((r) => r.id), id }, 2));
      for (const r of some) r.defaultBranchRef = d.nodes.find((n) => n?.id === r.id)?.defaultBranchRef ?? null;
    } catch (e) {
      if (some.length > 1) for (const r of some) await count([r]);
      else {
        console.error(`github ${login}: no commit count for one repo (${(e as Error).message})`);
        some[0]!.defaultBranchRef = null;
      }
    }
  };
  await Promise.all(chunks(repos, 8).map(count));
}

/** Reads the languages of these repos. Throws when GitHub doesn't answer; one deleted just now keeps what it had. */
async function readLanguages(repos: Listed[]): Promise<void> {
  const read = async (some: Listed[]): Promise<void> => {
    try {
      const d = await gql<{ nodes: ({ id: string; languages: Repo["languages"] | null } | null)[] }>(`query($ids:[ID!]!){ nodes(ids:$ids){ ... on Repository{ id ${LANGUAGES} } } }`, { ids: some.map((r) => r.id) });
      for (const r of some) {
        const languages = d.nodes.find((n) => n?.id === r.id)?.languages;
        if (!languages) throw new Error("GitHub left out a repo's languages");
        r.languages = languages;
      }
    } catch (e) {
      if (!(e instanceof NotFound)) throw e;
      if (some.length > 1) for (const r of some) await read([r]);
    }
  };
  await Promise.all(chunks(repos, 50).map(read));
}

/**
 * Someone's profile and repos. `counted` is the same person once their commits in every repo are counted, which can take much
 * longer on a big account: what doesn't need the counts can start before that.
 */
export async function openUser(login: string): Promise<{ user: GitHubUser; counted: Promise<GitHubUser> }> {
  // history(author:{id}) needs the node id, so resolve it first (cheap).
  const idq = await gql<{ user: { id: string; repositories: { totalCount: number } } | null }>(
    `query($l:String!){user(login:$l){id repositories(${OWN}){totalCount}}}`,
    { l: login },
  );
  if (!idq.user) throw new NotFound(login);
  const vars = { l: login, id: idq.user.id };
  if (idq.user.repositories.totalCount < MANY_REPOS)
    try {
      // once: what was too slow is too slow again, and the way below has the same answers
      const user = GitHubUser.parse((await gql<{ user: unknown }>(userQuery(`${LANGUAGES} ${HISTORY}`), vars, 1)).user);
      return { user, counted: Promise.resolve(user) };
    } catch (e) {
      if (e instanceof NotFound) throw e;
    }
  // Counting someone's commits in every repo can take longer than GitHub allows (a fork of Linux alone does).
  // So: the repos first, then the commit counts a few repos at a time.
  const { user } = await gql<{ user: { repositories: Page } }>(
    userQuery(`id ${LANGUAGES}`).replace("$id:ID!", "").replace("$l:String!,", "$l:String!"),
    { l: login },
  );
  const repos = await allRepos(login, user.repositories, `id ${LANGUAGES}`);
  user.repositories.nodes = repos;
  for (const r of repos) r.defaultBranchRef = null;
  const listed = GitHubUser.parse(user);
  return { user: listed, counted: countCommits(login, vars.id, repos).then(() => GitHubUser.parse(user)) };
}

/** GitHub works out some things a while after a push, like a repo's languages. And a push while we were asking may be in one
 *  answer and not in another. So a repo pushed to this shortly before a fetch, or during it, is asked about again in the next. */
const SETTLES = 10 * 60_000;
const settled = (pushedAt: string | null, asked: number, after = SETTLES) => !!pushedAt && Date.parse(pushedAt) < asked - after;
/** Its languages seem to take GitHub longer at times: the checks in short.ts found old ones twice in the first day, both for
 *  someone who had pushed an hour or two before. They go along in the question about the repos that moved, so asking for hours
 *  costs little. */
const LANGUAGES_SETTLE = 6 * 60 * 60_000;

/** Whether the commits and languages we have of a repo still stand. A renamed repo is a new name, and a new one under an old
 *  name was made at another time. No count means GitHub had no answer. */
const keeps = (o: Repo | undefined, r: Pick<Repo, "createdAt" | "pushedAt">, was: LastFetch): o is Repo =>
  !!o && o.createdAt === r.createdAt && o.pushedAt === r.pushedAt && settled(r.pushedAt, Date.parse(was.activity.fetchedAt)) && !!o.defaultBranchRef?.target?.history?.nodes;
const keepsLanguages = (o: Repo | undefined, r: Pick<Repo, "createdAt" | "pushedAt">, was: LastFetch) =>
  keeps(o, r, was) && settled(r.pushedAt, Date.parse(was.activity.fetchedAt), LANGUAGES_SETTLE);
/** The same for the days of work in a repo: GitHub says the same about it, and no commit is older than the year we look at. */
const keepsDays = (a: Activity["repos"][number] | undefined, as: string | undefined, since: number): a is Activity["repos"][number] =>
  !!a?.seen && !a.seen.fresh && a.seen.as === as && (!a.seen.from || Date.parse(a.seen.from) >= since);

/**
 * Holds what a short fetch kept, hours ago, against a full one: what isn't the same, by field. Left out is what changes
 * without a push: a repo that has another default branch now, and the share of stars that count.
 */
export function checkKept(was: LastFetch, now: LastFetch): string[] {
  const wrong = new Set<string>();
  const old = new Map(was.user.repositories.nodes.map((r) => [r.name, r]));
  for (const r of now.user.repositories.nodes) {
    const o = old.get(r.name);
    // no name now: GitHub couldn't count it this time
    if (!keeps(o, r, was) || r.defaultBranchRef?.name !== o.defaultBranchRef!.name) continue;
    if (!Bun.deepEquals(o.defaultBranchRef, r.defaultBranchRef)) wrong.add("commits");
    if (keepsLanguages(o, r, was) && !Bun.deepEquals(o.languages, r.languages)) wrong.add("languages");
  }
  const had = new Map(was.activity.repos.map((a) => [a.repo, a]));
  for (const b of now.activity.repos) {
    const a = had.get(b.repo);
    if (keepsDays(a, b.seen?.as, Date.parse(now.activity.fetchedAt) - YEAR)) for (const k of DAYS) if (!Bun.deepEquals(a[k], b[k])) wrong.add("days");
  }
  return [...wrong];
}

/**
 * The same as openUser for someone we have from before: their commits and languages are only asked for in repos pushed to
 * since. What changes without a push (stars, description, archived) is read for every repo, as always. Null when the name
 * belongs to another account now.
 */
export async function reopenUser(login: string, was: LastFetch): Promise<{ user: GitHubUser; counted: Promise<GitHubUser> } | null> {
  const [{ user: profile }, { totalCount, repos }] = await Promise.all([
    gql<{ user: { id: string } | null }>(`query($l:String!){ user(login:$l){ ${PROFILE} } }`, { l: login }),
    gql<{ user: { repositories: Page } | null }>(`query($l:String!){ user(login:$l){ ${repoPage("id")} } }`, { l: login }).then(async ({ user }) => {
      if (!user) throw new NotFound(login);
      return { totalCount: user.repositories.totalCount, repos: await allRepos(login, user.repositories, "id") };
    }),
  ]);
  if (!profile) throw new NotFound(login);
  if (profile.id !== was.user.id) return null;
  const old = new Map(was.user.repositories.nodes.map((r) => [r.name, r]));
  const unsure = repos.filter((r) => !keepsLanguages(old.get(r.name), r, was));
  const moved = repos.filter((r) => {
    const o = old.get(r.name);
    const same = keeps(o, r, was);
    r.languages = o?.languages ?? { edges: [] };
    r.defaultBranchRef = same ? o.defaultBranchRef : null;
    return !same;
  });
  const user = { ...profile, repositories: { totalCount, nodes: repos } };
  const listed = GitHubUser.parse(user);
  return { user: listed, counted: Promise.all([countCommits(login, was.user.id, moved), readLanguages(unsure)]).then(() => GitHubUser.parse(user)) };
}

export const fetchUser = async (login: string): Promise<GitHubUser> => (await openUser(login)).counted;

/** Someone's own repos by name, for picks that are not in the list above (made since it was read). One that is gone is left out. */
export async function fetchRepos(login: string, id: string, names: string[]): Promise<Repo[]> {
  const q = `query($l:String!,$n:String!,$id:ID!){ user(login:$l){ repository(name:$n){
    ${REPO} ${LANGUAGES} ${HISTORY} } } }`;
  const got = await Promise.all(
    names.map((n) =>
      gql<{ user: { repository: unknown } | null }>(q, { l: login, n, id }, 2)
        .then((d) => (d.user?.repository ? [RepoNode.parse(d.user.repository)] : []))
        .catch((e) => {
          if (!(e instanceof NotFound)) console.error(`github ${login}: one picked repo not read (${(e as Error).message})`);
          return [];
        }),
    ),
  );
  return got.flat();
}

export async function fetchMergedOutsidePRs(login: string): Promise<{ total: number; prs: PullRequest[] }> {
  // public only, like the repos (OWN); up to 300 most recent, so a run of self-merged team PRs doesn't hide older PRs that others accepted.
  // 25 at a time: GitHub gives up (502) on 50 for the people with the most
  const q = `query($q:String!,$after:String){ search(query:$q, type:ISSUE, first:25, after:$after){ issueCount pageInfo{hasNextPage endCursor} nodes{ ... on PullRequest{
    additions deletions title createdAt mergedAt url mergedBy{login} changedFiles files(first:10){nodes{path}}
    repository{ nameWithOwner stargazerCount isPrivate owner{ login ... on User{createdAt} ... on Organization{createdAt} } } } } } }`;
  const prs: PullRequest[] = [];
  let total = 0;
  let after: string | null = null;
  for (let page = 0; page < 12; page++) {
    const d: { search: { issueCount: number; pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: unknown[] } } = await gql(q, {
      q: `author:${login} is:pr is:merged is:public -user:${login}`,
      after,
    });
    total = d.search.issueCount;
    prs.push(...d.search.nodes.map((n) => PR.safeParse(n)).flatMap((r) => (r.success ? [r.data] : [])));
    if (!d.search.pageInfo.hasNextPage) break;
    after = d.search.pageInfo.endCursor;
  }
  return { total, prs };
}

/** Empty when they have none; null when it couldn't be read, which says nothing about what is in it. */
export async function fetchProfileReadme(login: string): Promise<string | null> {
  for (let tries = 0; tries < 2; tries++) {
    if (tries) await sleep(1_000);
    try {
      const res = await fetch(`https://raw.githubusercontent.com/${login}/${login}/HEAD/README.md`, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 404) return "";
      if (res.ok) return (await res.text()).slice(0, 50_000);
    } catch {
      // no answer, or one that stopped halfway
    }
  }
  return null;
}

export async function searchUsers(q: string): Promise<string[]> {
  const logins: string[] = [];
  for (let page = 1; page <= 10; page++) {
    const d = await rest<{ items: { login: string; type: string }[] }>(
      `search/users?q=${encodeURIComponent(q)}&per_page=100&page=${page}`,
    );
    logins.push(...d.items.filter((i) => i.type === "User").map((i) => i.login));
    if (d.items.length < 100) break;
    await sleep(2_500);
  }
  return logins;
}

// ---- v0.3 activity (ADR 0006): public commit metadata, contributions on others' repos, stargazer sample ----

export type Activity = {
  /** `seen`: what these days were worked out from, so they stand until that changes (missing when GitHub didn't answer in full).
   *  `as`: all GitHub said about the repo and their days in it; `from`: the oldest commit read; `fresh`: pushed to just before */
  repos: (RepoActivity & { repo: string; seen?: { as: string; from: string | null; fresh?: true } })[];
  /** days with a PR, issue or review on someone else's public repo */
  otherDays: string[];
  /** share of sampled stars that count, per own repo name */
  starRate: Record<string, number>;
  fetchedAt: string;
  /** week starts (YYYY-MM-DD) with real private commits, verified through the GitHub App (Tier 2, ADR 0008); set by build.ts */
  verifiedPrivateWeeks?: string[];
};

/** What is worked out about the days in a repo. */
export const DAYS = ["days", "excluded", "passRate", "late", "moved"] as const;

/** What a fetch of only what moved builds on. Anything missing or odd in it, and everything is asked again. */
export const LastFetch = z.object({
  user: GitHubUser,
  activity: z.object({
    repos: z.array(
      z
        .object({ repo: z.string(), days: z.array(z.string()), excluded: z.record(z.number()), passRate: z.number(), seen: z.object({ as: z.string(), from: z.string().datetime().nullable(), fresh: z.literal(true).optional() }).optional() })
        .passthrough(),
    ),
    starRate: z.record(z.number()),
    fetchedAt: z.string().datetime(),
  }),
});
export type LastFetch = { user: GitHubUser; activity: Activity };

type ContribRepo = {
  repository: { name: string; owner: { login: string }; isPrivate: boolean; isFork: boolean; createdAt: string; pushedAt: string | null };
  contributions: { nodes: { occurredAt: string; commitCount: number }[] };
};
type Other = { occurredAt: string; r: { repository: { isPrivate: boolean; owner: { login: string } } } | null };

const ACTIVITY_Q = `query($l:String!){ user(login:$l){ contributionsCollection{
  commitContributionsByRepository(maxRepositories:25){ repository{ name owner{login} isPrivate isFork createdAt pushedAt } contributions(first:100){ nodes{occurredAt commitCount} } }
  pullRequestContributions(first:100){ nodes{ occurredAt r:pullRequest{ repository{isPrivate owner{login}} } } }
  issueContributions(first:100){ nodes{ occurredAt r:issue{ repository{isPrivate owner{login}} } } }
  pullRequestReviewContributions(first:100){ nodes{ occurredAt r:pullRequestReview{ repository{isPrivate owner{login}} } } }
} } }`;

/** How far back days of work are looked at, with a day to spare. */
const YEAR = 366 * 86_400_000;

/** With `was`, only repos that moved since are read again. `listed` is their repos today, when they are still being read. */
export async function fetchActivity(user: GitHubUser, now = Date.now(), was?: LastFetch, listed: GitHubUser | Promise<GitHubUser> = user): Promise<Activity> {
  const login = user.login.toLowerCase();
  const since = new Date(now - YEAR).toISOString();
  const d = await gql<{ user: { contributionsCollection: {
    commitContributionsByRepository: ContribRepo[];
    pullRequestContributions: { nodes: Other[] }; issueContributions: { nodes: Other[] }; pullRequestReviewContributions: { nodes: Other[] };
  } } | null }>(ACTIVITY_Q, { l: user.login });
  if (!d.user) throw new NotFound(user.login);
  const cc = d.user.contributionsCollection;

  const otherDays = [...cc.pullRequestContributions.nodes, ...cc.issueContributions.nodes, ...cc.pullRequestReviewContributions.nodes]
    .filter((n) => n.r && !n.r.repository.isPrivate && n.r.repository.owner.login.toLowerCase() !== login)
    .map((n) => n.occurredAt.slice(0, 10));

  // public, non-fork repos only (GitHub doesn't count commits in forks); the 15 busiest
  const repos = cc.commitContributionsByRepository
    .filter((r) => !r.repository.isPrivate && !r.repository.isFork)
    .sort((a, b) => b.contributions.nodes.length - a.contributions.nodes.length)
    .slice(0, 15);
  const nameOf = (r: ContribRepo) => `${r.repository.owner.login}/${r.repository.name}`;
  const seenAs = (r: ContribRepo) => Bun.hash(JSON.stringify(r)).toString(36);
  const out = new Map<ContribRepo, Activity["repos"][number]>();
  if (was) {
    const had = new Map(was.activity.repos.map((a) => [a.repo, a]));
    for (const r of repos) {
      const a = had.get(nameOf(r));
      if (keepsDays(a, seenAs(r), Date.parse(since))) out.set(r, a);
    }
  }
  const logs = await pushLogs(user.login);
  type Histories = Record<string, { defaultBranchRef: { name?: string; target: { history?: { nodes: CommitMeta[] } } | null } | null } | null>;
  const histories = (group: typeof repos, tries: number) => {
    const vars: Record<string, string> = { id: user.id, since };
    const parts = group.map((r, i) => {
      vars[`o${i}`] = r.repository.owner.login;
      vars[`n${i}`] = r.repository.name;
      return `r${i}: repository(owner:$o${i}, name:$n${i}){ defaultBranchRef{ name target{ ... on Commit{ history(first:100, author:{id:$id}, since:$since){ nodes{ oid author{date} authoredDate committedDate additions deletions message committer{ user{login} } } } } } } }`;
    });
    const q = `query($id:ID!,$since:GitTimestamp!,${group.map((_, i) => `$o${i}:String!,$n${i}:String!`).join(",")}){ ${parts.join("\n")} }`;
    return gql<Histories>(q, vars, tries);
  };
  for (const group of chunks(repos.filter((r) => !out.has(r)), 5)) {
    // GitHub gives up on finding one person's commits in a huge repo, and the other four go down with it. Then ask one by
    // one. Commits in the huge one can't be checked, so they don't count here; PRs merged into it still do.
    const h: Histories = await histories(group, 2).catch(async () => {
      const each: Histories = {};
      for (const [i, r] of group.entries())
        each[`r${i}`] = await histories([r], 2).then((x) => x.r0 ?? null).catch((e) => {
          console.error(`activity ${user.login}: no commits read for one repo (${(e as Error).message})`);
          return null;
        });
      return each;
    });
    (
      await Promise.all(
        group.map(async (r, i) => {
          const repo = nameOf(r);
          const branch = h[`r${i}`]?.defaultBranchRef;
          const nodes = branch?.target?.history?.nodes ?? [];
          const isProfile = repo.toLowerCase() === `${login}/${login}`;
          const oldest = nodes.length >= 100 ? nodes[nodes.length - 1]!.committedDate.slice(0, 10) : null;
          const contribDays = r.contributions.nodes.map((n) => n.occurredAt);
          const log = await logs.of({ ...r.repository, nameWithOwner: repo, main: branch?.name }, [...contribDays, ...nodes.flatMap((n) => [n.committedDate, n.authoredDate])], now);
          const a = classifyRepo(nodes, { isProfile, repoCreatedAt: r.repository.createdAt, log });
          // further back than the sample: only the days are known, and how many commits each has
          const countsAt = countsFrom(nodes.map((n) => n.oid ?? ""), log);
          const extra = extraDays(contribDays.map((d) => d.slice(0, 10)), a, oldest, isProfile);
          const late = [...(a.late ?? [])];
          const days = new Set(a.days);
          for (const n of r.contributions.nodes) {
            const day = n.occurredAt.slice(0, 10);
            if (!extra.includes(day)) continue;
            const at = countsAt(n.occurredAt, null);
            days.add(at.slice(0, 10));
            if (at !== n.occurredAt) late.push(...Array<string>(n.commitCount).fill(day));
          }
          const sure = !!branch?.target?.history?.nodes && !logs.unsure.has(repo);
          const from = nodes.reduce<string | null>((min, n) => (min && Date.parse(min) <= Date.parse(n.committedDate) ? min : n.committedDate), null);
          return { ...a, days: [...days].sort(), ...(late.length ? { late: late.sort() } : {}), repo, ...(sure ? { seen: { as: seenAs(r), from, ...(settled(r.repository.pushedAt, now) ? {} : { fresh: true as const }) } } : {}) };
        }),
      )
    ).forEach((a, i) => out.set(group[i]!, a));
  }
  await logs.save();

  // stargazer sample for the 5 most-starred own repos
  const top = (await listed).repositories.nodes.filter((r) => !r.isFork && r.stargazerCount > 0).sort((a, b) => b.stargazerCount - a.stargazerCount).slice(0, 5);
  const starRate: Record<string, number> = {};
  const starred = top.filter((r) => {
    const o = was?.user.repositories.nodes.find((x) => x.name === r.name && x.createdAt === r.createdAt && x.stargazerCount === r.stargazerCount);
    const rate = o && was!.activity.starRate[r.name];
    if (rate !== undefined) starRate[r.name] = rate;
    return rate === undefined;
  });
  if (starred.length) {
    const vars: Record<string, string> = { o: user.login };
    const parts = starred.map((r, i) => {
      vars[`n${i}`] = r.name;
      return `s${i}: repository(owner:$o, name:$n${i}){ stargazers(first:100, orderBy:{field:STARRED_AT, direction:DESC}){ edges{ starredAt node{ createdAt repositories{totalCount} } } } }`;
    });
    const q = `query($o:String!,${starred.map((_, i) => `$n${i}:String!`).join(",")}){ ${parts.join("\n")} }`;
    const s = await gql<Record<string, { stargazers: { edges: { starredAt: string; node: { createdAt: string; repositories: { totalCount: number } } }[] } } | null>>(q, vars);
    starred.forEach((r, i) => {
      const edges = s[`s${i}`]?.stargazers.edges;
      if (!edges) return; // no answer: every star counts for now (score.ts), and it is asked again
      const sample: Stargazer[] = edges.map((e) => ({ starredAt: e.starredAt, createdAt: e.node.createdAt, repos: e.node.repositories.totalCount }));
      starRate[r.name] = validStarRate(sample);
    });
  }
  return { repos: repos.map((r) => out.get(r)!), otherDays: [...new Set(otherDays)].sort(), starRate, fetchedAt: new Date(now).toISOString() };
}

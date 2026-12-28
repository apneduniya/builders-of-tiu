// GitHub API client: GraphQL with retries; token from `gh auth token` so no secret lives in the repo.
import { z } from "zod";
import { join } from "node:path";
import { type CommitMeta, classifyRepo, extraDays, type RepoActivity, type Stargazer, validStarRate } from "../activity";
import { paths, readJson, writeJson } from "../lib/paths";
import { gate } from "../lib/pool";
import { countsAt, LATE_DAYS, type Push, type PushLog } from "../pushes";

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

/** When GitHub last turned a question away because we ask too much. */
let refusedAt = 0;
export const lastRefused = () => refusedAt;

export async function gql<T>(query: string, variables: Record<string, unknown>, tries = 4): Promise<T> {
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
        refusedAt = Date.now();
        await sleep(limitWait(res.headers));
        continue;
      }
      if (body.errors?.some((e) => e.type === "NOT_FOUND")) throw new NotFound(body.errors[0]!.message);
      if (body.data) return body.data; // partial data is still usable
      throw new Error(body.errors?.map((e) => e.message).join("; ") ?? "GraphQL error");
    }
    if (res && (res.status === 403 || res.status === 429)) {
      refusedAt = Date.now();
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
  return (await res.json()) as T;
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
  return {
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

const HISTORY = "defaultBranchRef{target{... on Commit{history(author:{id:$id}, first:1){totalCount nodes{committedDate}}}}}";
const REPO = `name isFork isPrivate isArchived isTemplate stargazerCount forkCount createdAt pushedAt homepageUrl diskUsage description
    primaryLanguage{name} languages(first:6){edges{size node{name}}}`;
/** Public only: the fetch token can also see its owner's private repos, and nobody else's, so they must not score. */
const OWN = "ownerAffiliations:OWNER, privacy:PUBLIC";
const repoPage = (perRepo: string, after = "") =>
  `repositories(${OWN}, first:100, orderBy:{field:PUSHED_AT,direction:DESC}${after}){ totalCount pageInfo{hasNextPage endCursor} nodes{ ${REPO} ${perRepo} } }`;
const userQuery = (perRepo: string) => `query($l:String!,$id:ID!){ user(login:$l){
  id login name bio company location websiteUrl createdAt
  followers{totalCount}
  socialAccounts(first:10){nodes{provider url}}
  ${repoPage(perRepo)}
  contributionsCollection{ restrictedContributionsCount contributionCalendar{ totalContributions weeks{contributionDays{contributionCount date}} } }
  organizations(first:20){nodes{login}}
}}`;

/** From this many repos on, one question for everything is too slow: GitHub gives up after 10 s. On 27 Dec 2026 it did for
 *  accounts with 71 and 97 repos and for every one with more than 100; with 60 or fewer it took 6 to 9 s. */
const MANY_REPOS = 60;
/** Commit counts asked for at once, by everyone being fetched together: GitHub locks us out when we ask for too much. */
const counting = gate(4);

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
      const user = GitHubUser.parse((await gql<{ user: unknown }>(userQuery(HISTORY), vars, 1)).user);
      return { user, counted: Promise.resolve(user) };
    } catch (e) {
      if (e instanceof NotFound) throw e;
    }
  // Counting someone's commits in every repo can take longer than GitHub allows (a fork of Linux alone does).
  // So: the repos first, then the commit counts a few repos at a time.
  type Page = { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: { id: string; defaultBranchRef: unknown }[] };
  const { user } = await gql<{ user: { repositories: Page } }>(
    userQuery("id").replace("$id:ID!", "").replace("$l:String!,", "$l:String!"),
    { l: login },
  );
  // GitHub lists 100 at a time. By id, because a push while we read moves a repo from one page to another.
  const byId = new Map(user.repositories.nodes.map((r) => [r.id, r]));
  for (let page = user.repositories.pageInfo; page.hasNextPage; ) {
    const next = await gql<{ user: { repositories: Page } | null }>(`query($l:String!,$after:String!){ user(login:$l){ ${repoPage("id", ", after:$after")} } }`, {
      l: login,
      after: page.endCursor,
    });
    if (!next.user) throw new NotFound(login);
    for (const r of next.user.repositories.nodes) byId.set(r.id, r);
    page = next.user.repositories.pageInfo;
  }
  const repos = [...byId.values()];
  user.repositories.nodes = repos;
  const count = async (some: typeof repos): Promise<void> => {
    try {
      const q = `query($ids:[ID!]!,$id:ID!){ nodes(ids:$ids){ ... on Repository{ id ${HISTORY} } } }`;
      const d = await counting(() => gql<{ nodes: ({ id: string; defaultBranchRef: unknown } | null)[] }>(q, { ids: some.map((r) => r.id), id: vars.id }, 2));
      for (const r of some) r.defaultBranchRef = d.nodes.find((n) => n?.id === r.id)?.defaultBranchRef ?? null;
    } catch (e) {
      if (some.length > 1) for (const r of some) await count([r]);
      else {
        console.error(`github ${login}: no commit count for one repo (${(e as Error).message})`);
        some[0]!.defaultBranchRef = null;
      }
    }
  };
  for (const r of repos) r.defaultBranchRef = null;
  const listed = GitHubUser.parse(user);
  return { user: listed, counted: Promise.all(chunks(repos, 8).map(count)).then(() => GitHubUser.parse(user)) };
}

export const fetchUser = async (login: string): Promise<GitHubUser> => (await openUser(login)).counted;

/** Someone's own repos by name, for picks that are not in the list above (made since it was read). One that is gone is left out. */
export async function fetchRepos(login: string, id: string, names: string[]): Promise<Repo[]> {
  const q = `query($l:String!,$n:String!,$id:ID!){ user(login:$l){ repository(name:$n){
    ${REPO} ${HISTORY} } } }`;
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
  // public only, like the repos (OWN); up to 300 most recent, so a run of self-merged team PRs doesn't hide older PRs that others accepted
  const q = `query($q:String!,$after:String){ search(query:$q, type:ISSUE, first:50, after:$after){ issueCount pageInfo{hasNextPage endCursor} nodes{ ... on PullRequest{
    additions deletions title createdAt mergedAt url mergedBy{login}
    repository{ nameWithOwner stargazerCount isPrivate owner{ login ... on User{createdAt} ... on Organization{createdAt} } } } } } }`;
  const prs: PullRequest[] = [];
  let total = 0;
  let after: string | null = null;
  for (let page = 0; page < 6; page++) {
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

export async function fetchProfileReadme(login: string): Promise<string> {
  const res = await fetch(`https://raw.githubusercontent.com/${login}/${login}/HEAD/README.md`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  return res?.ok ? (await res.text()).slice(0, 50_000) : "";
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
  repos: (RepoActivity & { repo: string })[];
  /** days with a PR, issue or review on someone else's public repo */
  otherDays: string[];
  /** share of sampled stars that count, per own repo name */
  starRate: Record<string, number>;
  fetchedAt: string;
  /** week starts (YYYY-MM-DD) with real private commits, verified through the GitHub App (Tier 2, ADR 0008); set by build.ts */
  verifiedPrivateWeeks?: string[];
};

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

export async function fetchActivity(user: GitHubUser, now = Date.now()): Promise<Activity> {
  const login = user.login.toLowerCase();
  const since = new Date(now - 366 * 86_400_000).toISOString();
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
  const out: Activity["repos"] = [];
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
  for (const group of chunks(repos, 5)) {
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
    out.push(
      ...(await Promise.all(
        group.map(async (r, i) => {
          const repo = `${r.repository.owner.login}/${r.repository.name}`;
          const branch = h[`r${i}`]?.defaultBranchRef;
          const nodes = branch?.target?.history?.nodes ?? [];
          const isProfile = repo.toLowerCase() === `${login}/${login}`;
          const oldest = nodes.length >= 100 ? nodes[nodes.length - 1]!.committedDate.slice(0, 10) : null;
          const contribDays = r.contributions.nodes.map((n) => n.occurredAt);
          const log = await logs.of({ ...r.repository, nameWithOwner: repo, main: branch?.name }, [...contribDays, ...nodes.flatMap((n) => [n.committedDate, n.authoredDate])], now);
          const a = classifyRepo(nodes, { isProfile, repoCreatedAt: r.repository.createdAt, log });
          // further back than the sample: only the days are known, and how many commits each has
          const shas = nodes.map((n) => n.oid ?? "");
          const extra = extraDays(contribDays.map((d) => d.slice(0, 10)), a, oldest, isProfile);
          const late = [...(a.late ?? [])];
          const days = new Set(a.days);
          for (const n of r.contributions.nodes) {
            const day = n.occurredAt.slice(0, 10);
            if (!extra.includes(day)) continue;
            const at = countsAt(n.occurredAt, null, shas, log);
            days.add(at.slice(0, 10));
            if (at !== n.occurredAt) late.push(...Array<string>(n.commitCount).fill(day));
          }
          return { ...a, days: [...days].sort(), ...(late.length ? { late: late.sort() } : {}), repo };
        }),
      )),
    );
  }
  await logs.save();

  // stargazer sample for the 5 most-starred own repos
  const starred = user.repositories.nodes.filter((r) => !r.isFork && r.stargazerCount > 0).sort((a, b) => b.stargazerCount - a.stargazerCount).slice(0, 5);
  const starRate: Record<string, number> = {};
  if (starred.length) {
    const vars: Record<string, string> = { o: user.login };
    const parts = starred.map((r, i) => {
      vars[`n${i}`] = r.name;
      return `s${i}: repository(owner:$o, name:$n${i}){ stargazers(first:100, orderBy:{field:STARRED_AT, direction:DESC}){ edges{ starredAt node{ createdAt repositories{totalCount} } } } }`;
    });
    const q = `query($o:String!,${starred.map((_, i) => `$n${i}:String!`).join(",")}){ ${parts.join("\n")} }`;
    const s = await gql<Record<string, { stargazers: { edges: { starredAt: string; node: { createdAt: string; repositories: { totalCount: number } } }[] } } | null>>(q, vars);
    starred.forEach((r, i) => {
      const edges = s[`s${i}`]?.stargazers.edges ?? [];
      const sample: Stargazer[] = edges.map((e) => ({ starredAt: e.starredAt, createdAt: e.node.createdAt, repos: e.node.repositories.totalCount }));
      starRate[r.name] = validStarRate(sample);
    });
  }
  return { repos: out, otherDays: [...new Set(otherDays)].sort(), starRate, fetchedAt: new Date(now).toISOString() };
}

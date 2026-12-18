// GitHub API client: GraphQL with retries; token from `gh auth token` so no secret lives in the repo.
import { z } from "zod";

const UA = "tiu-leaderboard (https://boogles.dev)";
let token: string | null = null;

async function getToken() {
  if (token) return token;
  token = process.env.GITHUB_TOKEN ?? (await Bun.$`gh auth token`.text()).trim();
  return token;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${await getToken()}`, "User-Agent": UA, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(60_000),
    }).catch(() => null);
    if (res?.ok) {
      const body = (await res.json()) as { data?: T; errors?: { message: string; type?: string }[] };
      if (body.data && !body.errors?.length) return body.data;
      if (body.errors?.some((e) => e.type === "NOT_FOUND")) throw new NotFound(body.errors[0]!.message);
      if (body.data) return body.data; // partial data is still usable
      throw new Error(body.errors?.map((e) => e.message).join("; ") ?? "GraphQL error");
    }
    if (res && (res.status === 403 || res.status === 429)) {
      const reset = Number(res.headers.get("x-ratelimit-reset") ?? 0) * 1000;
      await sleep(Math.max(5_000, Math.min(reset - Date.now(), 15 * 60_000)));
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
  homepageUrl: z.string().nullable(),
  diskUsage: z.number().nullable(),
  description: z.string().nullable(),
  primaryLanguage: z.object({ name: z.string() }).nullable(),
  languages: z.object({ edges: z.array(z.object({ size: z.number(), node: z.object({ name: z.string() }) })) }),
  defaultBranchRef: z
    .object({ target: z.object({ history: z.object({ totalCount: z.number() }).optional() }).nullable() })
    .nullable(),
});
export type Repo = z.infer<typeof RepoNode>;

const PR = z.object({
  additions: z.number(),
  deletions: z.number(),
  title: z.string(),
  repository: z.object({ nameWithOwner: z.string(), stargazerCount: z.number(), owner: z.object({ login: z.string() }) }),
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

const userQuery = (repos: number) => `query($l:String!){ user(login:$l){
  id login name bio company location websiteUrl createdAt
  followers{totalCount}
  socialAccounts(first:10){nodes{provider url}}
  repositories(ownerAffiliations:OWNER, first:${repos}, orderBy:{field:PUSHED_AT,direction:DESC}){ totalCount nodes{
    name isFork isArchived isTemplate stargazerCount forkCount createdAt pushedAt homepageUrl diskUsage description
    primaryLanguage{name} languages(first:6){edges{size node{name}}}
    defaultBranchRef{target{... on Commit{history(author:{id:$id}){totalCount}}}} } }
  contributionsCollection{ restrictedContributionsCount contributionCalendar{ totalContributions weeks{contributionDays{contributionCount date}} } }
  organizations(first:20){nodes{login}}
}}`;

export async function fetchUser(login: string): Promise<GitHubUser> {
  // history(author:{id}) needs the node id, so resolve it first (cheap).
  const idq = await gql<{ user: { id: string } | null }>(`query($l:String!){user(login:$l){id}}`, { l: login });
  if (!idq.user) throw new NotFound(login);
  for (const size of [100, 60, 30]) {
    try {
      const q = userQuery(size).replace("query($l:String!)", "query($l:String!,$id:ID!)");
      const d = await gql<{ user: unknown }>(q, { l: login, id: idq.user.id });
      return GitHubUser.parse(d.user);
    } catch (e) {
      if (e instanceof NotFound) throw e;
      if (size === 30) throw e;
    }
  }
  throw new Error("unreachable");
}

export async function fetchMergedOutsidePRs(login: string): Promise<{ total: number; prs: PullRequest[] }> {
  const q = `query($q:String!){ search(query:$q, type:ISSUE, first:100){ issueCount nodes{ ... on PullRequest{
    additions deletions title repository{ nameWithOwner stargazerCount owner{login} } } } } }`;
  const d = await gql<{ search: { issueCount: number; nodes: unknown[] } }>(q, {
    q: `author:${login} is:pr is:merged -user:${login}`,
  });
  const prs = d.search.nodes.map((n) => PR.safeParse(n)).flatMap((r) => (r.success ? [r.data] : []));
  return { total: d.search.issueCount, prs };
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

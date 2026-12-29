// A made-up GitHub with one person on it. It can change between two fetches, and it writes down what it was asked.

const DAY = 86_400_000;
/** Without milliseconds, as GitHub writes times. */
export const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");
type FakeRepo = { id: string; owner: string; name: string; createdAt: string; pushedAt: string; stars: number; description: string; language: string; isPrivate: boolean; branch: string; commits: { oid: string; at: string; lines: number }[] };

export class FakeGitHub {
  id = "U1";
  bio = "Builds things";
  repos: FakeRepo[] = [];
  prs = 3;
  readme = "# Hello";
  /** repos GitHub can't search for commits just now, by name */
  heavy = new Set<string>();
  /** the list a short fetch reads still says this: a full one asks in other words */
  stale?: FakeRepo[];
  /** happens just before a question of this kind is answered */
  before: (kind: string) => Response | Promise<Response> | void = () => {};
  asked = { kinds: [] as string[], counted: [] as string[], read: [] as string[], sampled: [] as string[] };
  private made = 0;

  constructor(readonly login: string) {}

  /** A repo with `n` commits, one every `every` days, the last one `ago` days ago. */
  add(name: string, ago: number, n = 3, every = 1, now = Date.now()): FakeRepo {
    const commits = Array.from({ length: n }, (_, i) => ({ oid: `${name}-${n - i}`, at: iso(now - (ago + i * every) * DAY), lines: 40 }));
    const r = { id: `R${++this.made}`, owner: this.login, name, createdAt: iso(now - 500 * DAY + this.made * 1000), pushedAt: commits[0]!.at, stars: 0, description: `About ${name}`, language: "Go", isPrivate: false, branch: "main", commits };
    this.repos.push(r);
    return r;
  }
  get(name: string): FakeRepo {
    return this.repos.find((r) => r.name === name)!;
  }
  push(name: string, now = Date.now()) {
    const r = this.get(name);
    r.commits.unshift({ oid: `${name}-${r.commits.length + 1}-${++this.made}`, at: iso(now), lines: 40 });
    r.pushedAt = iso(now);
  }
  forget() {
    this.asked = { kinds: [], counted: [], read: [], sampled: [] };
  }

  private own = (repos = this.repos) => repos.filter((r) => r.owner === this.login && !r.isPrivate).sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
  private branch = (r: FakeRepo, sinceMs = 0) => r.commits.filter((c) => Date.parse(c.at) >= sinceMs);
  private count(r: FakeRepo) {
    this.asked.counted.push(r.name);
    const c = this.branch(r);
    return { name: r.branch, target: { history: { totalCount: c.length, nodes: c.slice(0, 1).map((x) => ({ committedDate: x.at })) } } };
  }
  /** What the question asks about this repo, and nothing else: a field that wasn't asked for must not be used. */
  private fields = (r: FakeRepo, q: string) => ({
    id: r.id, name: r.name, isFork: false, isPrivate: r.isPrivate, isArchived: false, isTemplate: false, stargazerCount: r.stars, forkCount: 0, createdAt: r.createdAt, pushedAt: r.pushedAt,
    homepageUrl: null, diskUsage: 9, description: r.description, primaryLanguage: { name: r.language },
    ...(q.includes("languages(") ? { languages: this.languages(r) } : {}),
    ...(q.includes("history(") ? { defaultBranchRef: this.count(r) } : {}),
  });
  private languages = (r: FakeRepo) => ({ edges: [{ size: 1000 + r.commits.length, node: { name: r.language } }] });

  private kind = (q: string) =>
    /search\(/.test(q) ? "prs" : /stargazers\(/.test(q) ? "stars" : /additions deletions message/.test(q) ? "commits" : /commitContributionsByRepository/.test(q) ? "days"
      : /nodes\(ids/.test(q) ? (/languages/.test(q) ? "languages" : "counts") : /repository\(name/.test(q) ? "pick" : !/nodes\{ name/.test(q) ? (/bio company/.test(q) ? "profile" : "id") : /history\(/.test(q) ? "everything" : "repos";

  fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = String(input);
    const { query: q = "", variables: v = {} } = typeof init.body === "string" ? JSON.parse(init.body) : {};
    const kind = url.endsWith("/graphql") ? this.kind(q) : url.includes("/activity?") ? "push log" : url.includes("raw.githubusercontent") ? "readme" : "other";
    if (kind === "other") throw new Error(`not made up: ${url}`);
    this.asked.kinds.push(kind);
    const instead = await this.before(kind);
    if (instead) return instead;
    if (kind === "readme") return new Response(this.readme, { status: this.readme ? 200 : 404 });
    if (kind === "push log") {
      const r = this.repos.find((x) => url.includes(`/${x.owner}/${x.name}/activity`))!;
      return Response.json(r.commits.map((c, i) => ({ timestamp: c.at, activity_type: "push", ref: `refs/heads/${r.branch}`, before: r.commits[i + 1]?.oid ?? "0000", after: c.oid, actor: { login: this.login } })));
    }
    const heavy = (some: FakeRepo[]) => some.some((r) => this.heavy.has(r.name));
    const failed = () => new Response("<html>502</html>", { status: 502 });
    const gone = () => Response.json({ data: null, errors: [{ type: "NOT_FOUND", message: "Could not resolve" }] });

    if (kind === "prs") {
      const from = Number(v.after ?? 0);
      const page = Number(/first:(\d+), after/.exec(q)![1]);
      const nodes = Array.from({ length: Math.min(page, this.prs - from) }, (_, i) => ({ additions: 50, deletions: 4, title: `Add part ${from + i}`, createdAt: "2026-11-01T00:00:00Z", mergedAt: "2026-11-02T00:00:00Z", url: `https://github.com/a/b/pull/${from + i}`, mergedBy: { login: "m" }, ...(q.includes("files(") ? { changedFiles: 1, files: { nodes: [{ path: `src/part-${from + i}.ts` }] } } : {}), repository: { nameWithOwner: "a/b", stargazerCount: 90, isPrivate: false, owner: { login: "a", createdAt: "2020-01-01T00:00:00Z" } } }));
      return Response.json({ data: { search: { issueCount: this.prs, pageInfo: { hasNextPage: from + page < this.prs, endCursor: String(from + page) }, nodes } } });
    }
    if (kind === "counts" || kind === "languages") {
      const some = (v.ids as string[]).map((id) => this.repos.find((r) => r.id === id && !r.isPrivate));
      if (some.some((r) => !r)) return gone();
      if (kind === "counts" && heavy(some as FakeRepo[])) return failed();
      return Response.json({ data: { nodes: some.map((r) => ({ id: r!.id, ...(kind === "counts" ? { defaultBranchRef: this.count(r!) } : { languages: this.languages(r!) }) })) } });
    }
    const names = Object.entries(v as Record<string, string>).filter(([k]) => /^n\d/.test(k)).map(([, n]) => n);
    if (kind === "commits") {
      const some = names.map((n, i) => this.repos.find((r) => r.name === n && r.owner === v[`o${i}`])!);
      if (heavy(some)) return failed();
      return Response.json({ data: Object.fromEntries(some.map((r, i) => {
        this.asked.read.push(r.name);
        const nodes = this.branch(r, Date.parse(v.since)).slice(0, 100).map((c) => ({ oid: c.oid, author: { date: c.at }, authoredDate: c.at, committedDate: c.at, additions: c.lines, deletions: 0, message: `Work ${c.oid}`, committer: { user: { login: this.login } } }));
        return [`r${i}`, { defaultBranchRef: { name: r.branch, target: { history: { nodes } } } }];
      })) });
    }
    if (kind === "stars") {
      this.asked.sampled.push(...names);
      return Response.json({ data: Object.fromEntries(names.map((n, i) => [`s${i}`, { stargazers: { edges: Array.from({ length: this.get(n).stars }, (_, k) => ({ starredAt: "2026-12-01T00:00:00Z", node: { createdAt: k % 2 ? "2026-11-30T00:00:00Z" : "2020-01-01T00:00:00Z", repositories: { totalCount: 0 } } })) } }])) });
    }
    if (v.l !== this.login) return gone();
    if (kind === "pick") {
      const r = this.get(v.n);
      return r ? Response.json({ data: { user: { repository: this.fields(r, q) } } }) : gone();
    }
    if (kind === "days") {
      const year = Date.now() - 365 * DAY;
      const byRepo = this.repos.flatMap((r) => {
        const days = new Map<string, number>();
        for (const c of this.branch(r, year)) days.set(c.at.slice(0, 10), (days.get(c.at.slice(0, 10)) ?? 0) + 1);
        return days.size ? [{ repository: { name: r.name, owner: { login: r.owner }, isPrivate: r.isPrivate, isFork: false, createdAt: r.createdAt, pushedAt: r.pushedAt }, contributions: { nodes: [...days].slice(0, 100).map(([d, commitCount]) => ({ occurredAt: `${d}T08:00:00Z`, commitCount })) } }] : [];
      });
      return Response.json({ data: { user: { contributionsCollection: { commitContributionsByRepository: byRepo.slice(0, 25), pullRequestContributions: { nodes: [] }, issueContributions: { nodes: [] }, pullRequestReviewContributions: { nodes: [] } } } } });
    }
    const own = this.own(kind === "repos" && !q.includes("languages(") ? this.stale : this.repos);
    if (kind === "id") return Response.json({ data: { user: { id: this.id, repositories: { totalCount: own.length } } } });
    const from = Number(v.after ?? 0);
    const page = own.slice(from, from + 100);
    if (kind === "everything" && heavy(page)) return failed();
    return Response.json({ data: { user: {
      ...(q.includes("bio company")
        ? { id: this.id, login: this.login, name: "Made Up", bio: this.bio, company: null, location: null, websiteUrl: null, createdAt: "2020-01-01T00:00:00Z", followers: { totalCount: 1 }, socialAccounts: { nodes: [] }, organizations: { nodes: [] }, contributionsCollection: { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: own.reduce((n, r) => n + r.commits.length, 0), weeks: [] } } }
        : {}),
      ...(kind === "profile" ? {} : { repositories: { totalCount: own.length, pageInfo: { hasNextPage: from + 100 < own.length, endCursor: String(from + 100) }, nodes: page.map((r) => this.fields(r, q)) } }),
    } } });
  };
}

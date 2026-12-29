// Activity feed (docs/specs/recent-activity.md): what listed people did in the last 30 days, rebuilt from the raw
// data on every run. Only work that already passes the scoring filters becomes an event, so the feed never rewards
// volume, and only public repos appear. Rebuilt (not appended) each day, so a repo made private or deleted, or a
// person who opts out, drops out of the feed on the next run.
import { z } from "zod";
import type { ClaimsFile } from "./claims";
import type { PersonRaw } from "./fetch";
import type { Snapshot } from "./schema";
import { changes, type StateDay } from "./feed-state";
import { piiIn } from "./pii";
import { isAcceptedByOthers, isMeaningfulPR, isProject } from "./score";

export const FEED_DAYS = 30;
/** Show PR titles (Adarsh, 22 Dec 2026). FEED_PR_TITLES=0 falls back to "merged a PR into owner/repo". */
export const SHOW_PR_TITLES = process.env.FEED_PR_TITLES !== "0";
/** At most this many events per person per day, so one busy person doesn't fill the feed. */
const PER_PERSON_DAY = 2;

export const FeedKind = z.enum(["pr", "shipped", "level", "leetcode", "stars", "started", "claimed"]);
export type FeedKind = z.infer<typeof FeedKind>;
/** Order within a day: merged PRs first, then launches, new projects, new claims. */
const PRIORITY: Record<FeedKind, number> = { pr: 0, shipped: 1, level: 2, leetcode: 3, stars: 4, started: 5, claimed: 6 };

export const FeedEvent = z.object({
  id: z.string(),
  /** IST calendar day, YYYY-MM-DD */
  date: z.string(),
  /** when it happened (ISO); used for ordering within a day */
  at: z.string(),
  /** snapshot person id */
  person: z.string(),
  kind: FeedKind,
  /** owner/name */
  repo: z.string().nullable(),
  /** the PR title or the repo description, cleaned; null when there's nothing worth showing */
  text: z.string().nullable(),
  /** the PR, or the repo */
  url: z.string().nullable(),
  /** the live link of a shipped project */
  live: z.string().nullable(),
  /** that site's favicon, mirrored into web/public/favicons/ (favicons.ts); null or missing: show a globe */
  icon: z.string().nullable().optional(),
  /** merged PRs into the same repo on the same day, folded into one event */
  count: z.number().int(),
  lang: z.string().nullable(),
  /** stars on the repo the PR went into */
  stars: z.number().int().nullable(),
  // phase 2 (feed-state.ts): firsts found by comparing days
  /** level ups: the board and the level reached */
  board: z.enum(["github", "leetcode"]).nullable().optional(),
  level: z.string().nullable().optional(),
  /** LeetCode milestones: what was reached, and the mark (problems solved, 1 for a first hard, a rating) */
  metric: z.enum(["solved", "hard", "rating"]).nullable().optional(),
  value: z.number().int().nullable().optional(),
});
export type FeedEvent = z.infer<typeof FeedEvent>;

export const Feed = z.object({
  schema: z.literal(1),
  generatedAt: z.string(),
  days: z.number(),
  events: z.array(FeedEvent),
  /** events older than the feed window, kept a year so shared links keep working (archiveFeed); not listed anywhere */
  archive: z.array(FeedEvent).optional(),
});
export type Feed = z.infer<typeof Feed>;

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;
/** The calendar day in India for an instant. */
export const istDay = (iso: string) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 10);

/** FNV-1a, enough for a stable event id. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const LOW_SIGNAL = /^(fix(es|ed)?|update[sd]?|changes?|minor|wip|test(ing)?|merge|misc|refactor|cleanup|initial commit|first commit|dev|main|master|patch[- ]?\d*)$/i;

/**
 * A PR title or repo description made safe and short for a public page: no links, addresses, phone numbers or
 * handles, conventional-commit prefixes dropped, cut to `max` characters on a word boundary. Null when what's left
 * says nothing ("fix", "update", one word).
 */
export function cleanText(raw: string | null | undefined, max = 70): string | null {
  if (!raw) return null;
  let t = raw
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/https?:\/\/\S+|www\.\S+|\b[\w.-]+\.(?:com|in|io|dev|app|org|net|me|xyz|co)\/\S*/gi, " ")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/gi, " ")
    .replace(/(?:\+?\d[\d\s-]{8,}\d)/g, " ")
    .replace(/(^|\s)@[\w-]+/g, " ")
    .replace(/[`*>]|:[a-z_]+:/g, "")
    // as marks of Markdown, not in C# or user_id
    .replace(/(^|[^A-Za-z])#+/g, "$1")
    .replace(/(^|[^\p{L}\p{N}_])_+|_+(?=[^\p{L}\p{N}_]|$)/gu, "$1")
    .replace(/\[[^\]]*\]\s*/g, (m) => (/^\[(wip|draft|skip ci)\]/i.test(m) ? "" : m))
    .replace(/\s+/g, " ")
    .trim();
  // "feat(api): add x" -> "Add x"
  t = t.replace(/^(?:feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert)(?:\([^)]*\))?!?:\s*/i, "");
  t = t.replace(/^[-–—:|.\s]+/, "").replace(/[\s.,;:-]+$/, "");
  if (!t) return null;
  t = t[0]!.toUpperCase() + t.slice(1);
  if (LOW_SIGNAL.test(t) || t.split(" ").filter((w) => /[\p{L}\p{N}]/u.test(w)).length < 2) return null;
  if (t.length > max) {
    const cut = t.slice(0, max - 1);
    const sp = cut.lastIndexOf(" ");
    t = `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s.,;:-]+$/, "")}…`;
  }
  return t;
}

/** A live link we can show: http(s) to a real site. */
export function liveUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  const s = u.trim();
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const p = new URL(url);
    // a real site: not GitHub again, not a paper's DOI, never X or Instagram (PRODUCT.md: links shown)
    if (!/\./.test(p.hostname) || /(^|\.)(github\.com|doi\.org|x\.com|twitter\.com|instagram\.com)$/i.test(p.hostname)) return null;
    return p.toString();
  } catch {
    return null;
  }
}

/**
 * `last`: the feed as it was. A first (a level, a milestone) is found by comparing today with yesterday, and today is
 * looked at again every minute or so: it happened when it was first seen, not when it was last seen. Without this, one
 * level up made every look of that day a new feed, and every new feed a release.
 */
export function buildFeed(people: PersonRaw[], snap: Snapshot, claims: ClaimsFile | null, now = Date.now(), days: StateDay[] = [], last: Feed | null = null): Feed {
  const since = now - FEED_DAYS * DAY;
  const inWindow = (iso: string | null | undefined): iso is string => !!iso && Date.parse(iso) >= since && Date.parse(iso) <= now;
  // listed people only, keyed by GitHub node id (survives a username change)
  const byNode = new Map(snap.people.filter((p) => p.ghId).map((p) => [p.ghId!, p.id]));
  const events: FeedEvent[] = [];
  const ev = (e: Omit<FeedEvent, "id" | "date">, key: string): FeedEvent => ({ id: hash(`${e.person}|${e.kind}|${key}`), date: istDay(e.at), ...e });

  for (const p of people) {
    const g = p.github;
    if (!g) continue;
    const person = byNode.get(g.user.id);
    if (!person) continue;
    const login = g.user.login;

    // Merged PRs that someone else accepted, into public repos, folded per repo per day
    const prs = g.prs.filter(
      (pr) =>
        inWindow(pr.mergedAt) &&
        pr.repository.isPrivate === false &&
        isAcceptedByOthers(pr, login) &&
        isMeaningfulPR(pr) &&
        pr.repository.owner.login.toLowerCase() !== login.toLowerCase(),
    );
    const groups = new Map<string, typeof prs>();
    for (const pr of prs) {
      const k = `${pr.repository.nameWithOwner.toLowerCase()}|${istDay(pr.mergedAt!)}`;
      groups.set(k, [...(groups.get(k) ?? []), pr]);
    }
    for (const [k, list] of groups) {
      // lead with the PR that has a readable title and the biggest change
      const lead = [...list].sort((a, b) => Number(!!cleanText(b.title)) - Number(!!cleanText(a.title)) || b.additions + b.deletions - (a.additions + a.deletions))[0]!;
      const latest = list.map((x) => x.mergedAt!).sort().at(-1)!;
      events.push(
        ev(
          {
            at: latest,
            person,
            kind: "pr",
            repo: lead.repository.nameWithOwner,
            text: SHOW_PR_TITLES ? cleanText(lead.title) : null,
            url: list.length === 1 && lead.url ? lead.url : `https://github.com/${lead.repository.nameWithOwner}`,
            live: null,
            count: list.length,
            lang: null,
            stars: lead.repository.stargazerCount,
          },
          k,
        ),
      );
    }

    // New own projects that pass the project filter, public only; a live link makes it "shipped"
    for (const r of g.user.repositories.nodes) {
      if (r.isFork || r.isPrivate !== false || r.isArchived || r.isTemplate || !inWindow(r.createdAt) || !isProject(r).ok) continue;
      const live = liveUrl(r.homepageUrl);
      events.push(
        ev(
          {
            at: r.createdAt,
            person,
            kind: live ? "shipped" : "started",
            repo: `${login}/${r.name}`,
            text: cleanText(r.description, 90),
            url: `https://github.com/${login}/${r.name}`,
            live,
            count: 1,
            lang: r.primaryLanguage?.name ?? null,
            stars: null,
          },
          r.name.toLowerCase(),
        ),
      );
    }
  }

  // Claimed their profile (the person chose to be here, unlike being listed by the crawler)
  for (const c of claims?.claims ?? []) {
    const person = byNode.get(c.github_id);
    if (!person || c.hidden || !inWindow(c.claimed_at)) continue;
    events.push(ev({ at: c.claimed_at, person, kind: "claimed", repo: null, text: null, url: null, live: null, count: 1, lang: null, stars: null }, "claim"));
  }

  // Firsts from the daily state files: level ups, LeetCode milestones, star milestones (listed people only)
  const listedById = new Map(snap.people.map((p) => [p.id, p]));
  const none = { repo: null, text: null, url: null, live: null, count: 1, lang: null, stars: null };
  const firstSeen = new Map(last?.events.map((e) => [e.id, e.at]));
  const first = (e: Omit<FeedEvent, "id" | "date">, key: string) => {
    const seen = firstSeen.get(ev(e, key).id);
    return ev(seen && seen < e.at ? { ...e, at: seen } : e, key);
  };
  for (const c of changes(days, istDay(new Date(since).toISOString()))) {
    const p = listedById.get(c.person);
    if (!p || !inWindow(c.at)) continue;
    if (c.kind === "level") events.push(first({ ...none, at: c.at, person: c.person, kind: "level", board: c.board, level: c.level }, `${c.board}:${c.level}`));
    else if (c.kind === "leetcode")
      events.push(
        first(
          { ...none, at: c.at, person: c.person, kind: "leetcode", metric: c.metric, value: c.value, url: p.leetcode ? `https://leetcode.com/u/${p.leetcode}/` : null },
          `${c.metric}:${c.value}`,
        ),
      );
    else events.push(first({ ...none, at: c.at, person: c.person, kind: "stars", repo: c.repo, value: c.value, url: `https://github.com/${c.repo}` }, `${c.repo.toLowerCase()}:${c.value}`));
  }

  // newest day first; within a day by kind, then time
  events.sort((a, b) => b.date.localeCompare(a.date) || PRIORITY[a.kind] - PRIORITY[b.kind] || b.at.localeCompare(a.at));
  // Of two firsts of one kind, the one the feed has already told goes before a new one. By time, each would be the newer
  // one in turn: what isn't told has no time of its own yet
  const told = (e: FeedEvent) => Number((e.kind === "level" || e.kind === "leetcode" || e.kind === "stars") && firstSeen.has(e.id));
  const perDay = new Map<string, FeedEvent[]>();
  for (const e of events) {
    const k = `${e.person}|${e.date}`;
    perDay.set(k, [...(perDay.get(k) ?? []), e]);
  }
  const picked = new Set([...perDay.values()].flatMap((day) => day.sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || (a.kind === b.kind ? told(b) - told(a) : 0)).slice(0, PER_PERSON_DAY)));
  const kept = events.filter((e) => picked.has(e));
  const feed: Feed = { schema: 1, generatedAt: new Date(now).toISOString(), days: FEED_DAYS, events: kept };
  Feed.parse(feed);
  return feed;
}

/** How long a shared event link keeps working. */
export const ARCHIVE_DAYS = 365;

/**
 * Can this event still be shown in public? The person must still be listed, and the work it points at must still be
 * visible as public in today's data: the person's own repo (marked public), or a merged PR into that repo (marked
 * public). If today's data can't confirm it, the event is dropped: a repo made private looks exactly like one that
 * is missing, because the fetch only sees other people's public repos.
 */
export function stillPublic(e: FeedEvent, people: PersonRaw[], snap: Snapshot): boolean {
  const p = snap.people.find((x) => x.id === e.person);
  if (!p) return false;
  if (e.kind === "level" || e.kind === "leetcode" || e.kind === "claimed") return true;
  const raw = p.ghId ? people.find((x) => x.github?.user.id === p.ghId)?.github : undefined;
  if (!raw || !e.repo) return false;
  const repo = e.repo.toLowerCase();
  if (e.kind === "pr") return raw.prs.some((pr) => pr.repository.nameWithOwner.toLowerCase() === repo && pr.repository.isPrivate === false);
  return raw.user.repositories.nodes.some((r) => `${raw.user.login}/${r.name}`.toLowerCase() === repo && r.isPrivate === false);
}

/**
 * The year of events behind the 30-day feed, for share links: last run's feed and archive, minus anything still
 * inside the window (the fresh feed decides those), anything older than a year, anything no longer public, and
 * anything that looks like private data by today's rules, which may be stricter than when it was written.
 */
export function archiveFeed(fresh: Feed, prev: Feed | null, people: PersonRaw[], snap: Snapshot, now = Date.now()): FeedEvent[] {
  const windowStart = istDay(new Date(now - FEED_DAYS * DAY).toISOString());
  const oldest = istDay(new Date(now - ARCHIVE_DAYS * DAY).toISOString());
  const current = new Set(fresh.events.map((e) => e.id));
  const out = new Map<string, FeedEvent>();
  for (const e of [...(prev?.events ?? []), ...(prev?.archive ?? [])]) {
    if (current.has(e.id) || out.has(e.id) || e.date >= windowStart || e.date < oldest) continue;
    if (!piiIn(e) && stillPublic(e, people, snap)) out.set(e.id, e);
  }
  return [...out.values()].sort((a, b) => b.date.localeCompare(a.date));
}

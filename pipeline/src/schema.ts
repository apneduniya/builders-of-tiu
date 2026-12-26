// The public snapshot: the only data that leaves the server. The site imports these types
// (type-only), and the pipeline validates every snapshot against this schema before writing it.
// Adding a field here is a privacy decision: it must be public, and on the THREAT-MODEL allow-list.
import { z } from "zod";

export const LEVELS = ["newcomer", "starting", "builder", "strong", "top"] as const;
export const Level = z.enum(LEVELS);
export type Level = z.infer<typeof Level>;

export const Part = z.object({ key: z.string(), label: z.string(), points: z.number(), max: z.number(), detail: z.string() });
export type Part = z.infer<typeof Part>;

const Move = z.object({ d7: z.number().nullable(), d30: z.number().nullable(), d365: z.number().nullable(), isNew: z.boolean() });
export type Move = z.infer<typeof Move>;

const Board = z.object({
  score: z.number(), // points out of 100 (the sum of the parts)
  bq: z.number(), // Builder Quotient, the points on a 10-point curve (score.ts bq)
  level: Level,
  rank: z.number().nullable(), // null = resting: not building on this board lately (active.ts)
  parts: z.array(Part),
  flags: z.array(z.string()),
  move: Move,
  history: z.array(z.tuple([z.string(), z.number()])), // [YYYY-MM-DD, rank], every day of the last 30, one a week before
  why: z.string(), // one line: the part that carries this score, in plain words
  whyRow: z.string(), // the same, skipping parts the board row already shows as columns
});

export const GitHubBoard = Board.extend({
  stats: z.object({
    projects: z.number(),
    outsidePRs: z.number(),
    stars: z.number(),
    contributions: z.number(),
    activeWeeks: z.number(),
    longestStreak: z.number(),
    currentStreak: z.number(),
    languages: z.array(z.string()),
    weekly: z.array(z.number()), // last 52 weeks, oldest first
    daily: z.array(z.number()), // last 35 days, oldest first (5 x 7 grid in rows)
    calendar: z.array(z.number()), // last 371 days for the profile heatmap, oldest first
    calendarStart: z.string(), // date of calendar[0]
  }),
  repos: z.array(
    z.object({
      name: z.string(),
      counts: z.boolean(), // passes the project filter (SCORING.md)
      note: z.string(),
      description: z.string().nullable(),
      stars: z.number(),
      lang: z.string().nullable(),
      homepage: z.string().nullable(),
      commits: z.number(),
    }),
  ),
  pinned: z.literal(true).optional(), // the owner picked these repos and their order (ADR 0014)
});
export type GitHubBoard = z.infer<typeof GitHubBoard>;

export const LeetCodeBoard = Board.extend({
  solved: z.object({ easy: z.number(), medium: z.number(), hard: z.number(), total: z.number() }),
  rating: z.number().nullable(),
  contests: z.number(),
  topPercent: z.number().nullable(),
  activeDays30: z.number(), // days with an accepted submission among the recent list
});
export type LeetCodeBoard = z.infer<typeof LeetCodeBoard>;

export const Person = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), // URL slug: github login, or lc-<username>
  name: z.string(),
  github: z.string().nullable(),
  ghId: z.string().nullable(), // GitHub node id (public): how a sign-in is matched to this profile
  claimed: z.boolean(), // the owner signed in with GitHub and claimed it (docs/specs/claim-profile.md)
  elsewhere: z.literal(true).optional(), // joined from another college: their page doesn't say TIU (ADR 0013)
  leetcode: z.string().nullable(),
  linkedin: z.string().nullable(),
  website: z.string().url().nullable(),
  avatar: z.boolean(), // true when /avatars/<id>-96, -160, -256 and -512.webp exist
  year: z.string().nullable(),
  dept: z.string().nullable(),
  classOf: z.number().nullable(),
  gh: GitHubBoard.nullable(),
  lc: LeetCodeBoard.nullable(),
});
export type Person = z.infer<typeof Person>;

const LevelCounts = z.record(Level, z.number());

export const Snapshot = z.object({
  schema: z.literal(2),
  scoringVersion: z.string(),
  generatedAt: z.string(), // when this file was made
  dataAt: z.string().optional(), // when the data in it was fetched (build.ts); missing before 24 Dec 2026
  college: z.string(),
  board: z.object({
    counts: z.object({ listed: z.number(), rankedGithub: z.number(), rankedLeetcode: z.number() }),
    levels: z.object({ github: LevelCounts, leetcode: LevelCounts }),
    totals: z.object({
      outsidePRs: z.number(),
      contributions: z.number(),
      solved: z.number(),
      activeThisWeek: z.number(), // people with at least one contribution in the last 7 days
    }),
    weekly: z.object({ contributions: z.array(z.number()), activePeople: z.array(z.number()) }), // last 12 weeks, oldest first
    hasHistory: z.boolean(), // false until at least 7 days of snapshots exist
  }),
  people: z.array(Person),
});
export type Snapshot = z.infer<typeof Snapshot>;

export type BoardKey = "gh" | "lc";

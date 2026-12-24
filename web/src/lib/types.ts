// Client-safe shapes derived from the public snapshot (types only; the schema lives in the pipeline).
import type { Level, Move, Person } from "@pipeline/schema";

export type {
  GitHubBoard,
  LeetCodeBoard,
  Level,
  Move,
  Part,
  Person,
  Snapshot,
} from "@pipeline/schema";
export type BoardId = "github" | "leetcode";

/** A project on a profile. */
export type Repo = NonNullable<Person["gh"]>["repos"][number];

/** One row on a board: only what the list needs, so the page stays small. */
export type Row = {
  id: string;
  name: string;
  github: string | null;
  leetcode: string | null;
  linkedin: string | null;
  website: string | null;
  avatar: boolean;
  /** joined since the build: their picture isn't one of the site's files yet (lib/new-people.ts) */
  photo?: string | null;
  claimed: boolean;
  year: string | null;
  dept: string | null;
  /** null: resting, not building on this board lately (docs/SCORING.md, "Boards and ranks") */
  rank: number | null;
  /** points out of 100 (sum of the parts) */
  score: number;
  /** Builder Quotient, the headline number out of 10 */
  bq: number;
  level: Level;
  move: Move;
  why: string;
  parts: { key: string; label: string; points: number; max: number }[];
  /** github: projects, merged PRs; leetcode: solved, contest rating */
  a: number;
  b: number | null;
  /** github: the last 35 days of contributions; leetcode: [easy, medium, hard] */
  activity: number[];
};

export type SearchEntry = {
  id: string;
  name: string;
  github: string | null;
  leetcode: string | null;
  avatar: boolean;
  photo?: string | null;
  claimed: boolean;
  gh: number | null;
  lc: number | null;
  /** BQ and level on the person's main board (GitHub, else LeetCode) */
  bq: number | null;
  level: Level | null;
  year: string | null;
};

import type { Part } from "./types";

// How to move a part, in plain words, and how reachable it is for a student (0 = can't be moved, e.g. account age).
const HINT: Record<string, { ease: number; step: string; text: string }> = {
  outside: {
    ease: 1,
    step: "Get a pull request merged into someone else's repo",
    text: "Each one adds 2 or more points, more for popular repos.",
  },
  projects: {
    ease: 0.9,
    step: "Build a project that counts",
    text: "That means 5+ commits of your own, the last one pushed at least 24 hours after you created the repo. Each adds 4 points while you keep committing to it; after a year without your commits it counts half.",
  },
  shipping: {
    ease: 0.9,
    step: "Put a live link on your projects' GitHub pages",
    text: "Each shipped project you still work on adds 2 points.",
  },
  consistency: {
    ease: 0.8,
    step: "Build in public more weeks",
    text: "Each week with a real public commit, PR or review counts in full.",
  },
  breadth: {
    ease: 0.6,
    step: "Write real code in another language",
    text: "Each one adds 1.5 points.",
  },
  impact: {
    ease: 0.4,
    step: "Share what you build",
    text: "Stars and forks on your own repos add up to 16 points.",
  },
  tenure: { ease: 0, step: "", text: "" },
  recency: {
    ease: 1,
    step: "Solve anything this quarter",
    text: "Being active in the last 90 days is worth 5 points.",
  },
  solved: {
    ease: 0.8,
    step: "Solve more mediums and hards",
    text: "A hard counts six times an easy.",
  },
  contests: {
    ease: 0.7,
    step: "Join weekly contests",
    text: "Each one adds half a point, up to 10.",
  },
  rating: {
    ease: 0.6,
    step: "Raise your contest rating",
    text: "A rating above 1,400 earns points, at full weight after 3 contests.",
  },
};
const PRIVATE_WEEKS = {
  step: "Push some of your weekly work to a public repo",
  text: "Weeks with only private or automated work count at 25%.",
};
/** Most of their active weeks weren't public: "built in public in 11 of the last 52 weeks; 38 more weeks with only private…". */
function mostlyPrivate(detail: string): boolean {
  const pub = Number(/^built in public in (\d+)/.exec(detail)?.[1] ?? 0);
  const other = Number(
    /(\d+) more weeks? with only private/.exec(detail)?.[1] ?? 0,
  );
  return other > pub;
}

export type Tip = {
  part: Part;
  /** points still open in that part */
  gain: number;
  /** what to do, as a heading */
  step: string;
  /** what it is worth, or what counts */
  text: string;
};

/** The part with the most reachable room, and the one thing to do about it. */
export function fastestWayUp(parts: Part[]): Tip | null {
  let best: (Tip & { w: number }) | null = null;
  for (const p of parts) {
    const h = HINT[p.key];
    if (!h || h.ease === 0) continue;
    const room = p.max - p.points;
    if (room < 0.5) continue;
    const w = room * h.ease;
    if (best && w <= best.w) continue;
    const { step, text } =
      p.key === "consistency" && mostlyPrivate(p.detail) ? PRIVATE_WEEKS : h;
    best = { part: p, gain: Math.round(room * 10) / 10, step, text, w };
  }
  return best;
}

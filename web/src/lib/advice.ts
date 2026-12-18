import type { Part } from "./types";

// How to move a part, in plain words, and how reachable it is for a student (0 = can't be moved, e.g. account age).
const HINT: Record<string, { ease: number; text: string }> = {
  outside: {
    ease: 1,
    text: "Get pull requests merged into other people's repos. Each one adds 2 or more points, more for popular repos.",
  },
  projects: {
    ease: 0.9,
    text: "Build projects that pass the filter: 5+ commits of your own, worked on over more than one day. Each adds 4 points while you keep committing to it; after a year without your commits it counts half.",
  },
  shipping: {
    ease: 0.9,
    text: "Put a live link on your projects' GitHub pages. Each shipped project you still work on adds 2 points.",
  },
  consistency: {
    ease: 0.8,
    text: "Build in public more weeks. Each week with a real public commit, PR or review counts in full.",
  },
  breadth: {
    ease: 0.6,
    text: "Write real code in another language. Each one adds 1.5 points.",
  },
  impact: {
    ease: 0.4,
    text: "Stars and forks on your own repos add up to 16 points. Share what you build.",
  },
  tenure: { ease: 0, text: "" },
  recency: {
    ease: 1,
    text: "Solve anything this quarter. Being active in the last 90 days is worth 5 points.",
  },
  solved: {
    ease: 0.8,
    text: "Solve more mediums and hards. A hard counts six times an easy.",
  },
  contests: {
    ease: 0.7,
    text: "Join weekly contests. Each one adds half a point, up to 10.",
  },
  rating: {
    ease: 0.6,
    text: "Contest rating above 1,400 earns points, at full weight after 3 contests.",
  },
};

export function fastestWayUp(
  parts: Part[],
): { label: string; gain: number; text: string } | null {
  let best: { label: string; gain: number; text: string; w: number } | null =
    null;
  for (const p of parts) {
    const h = HINT[p.key];
    if (!h || h.ease === 0) continue;
    const room = p.max - p.points;
    const privateHeavy =
      p.key === "consistency" && /only private/.test(p.detail);
    if (room < 0.5) continue;
    const w = room * h.ease;
    const text = privateHeavy
      ? "Many of your active weeks are private-only, which count at 25%. Push some real work to a public repo those weeks."
      : h.text;
    if (!best || w > best.w)
      best = { label: p.label, gain: Math.round(room * 10) / 10, text, w };
  }
  return best && { label: best.label, gain: best.gain, text: best.text };
}

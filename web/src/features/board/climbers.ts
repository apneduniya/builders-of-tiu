import type { Row } from "@/lib/types";

const RANGES = [
  ["d30", "this month"],
  ["d7", "this week"],
] as const;

/** Who moved up the most: over 30 days once there is a month of history, over 7 before that. Fewer than three
 *  climbers isn't a list, so nothing is shown. */
export function climbers(rows: Row[], n = 5) {
  for (const [range, when] of RANGES) {
    if (!rows.some((r) => r.move[range] != null)) continue;
    const up = rows
      .filter((r) => (r.move[range] ?? 0) > 0)
      .sort((a, b) => b.move[range]! - a.move[range]! || a.rank! - b.rank!)
      .slice(0, n);
    return up.length >= 3 ? { range, when, rows: up } : null;
  }
  return null;
}

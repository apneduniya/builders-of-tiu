import type { Level } from "./types";

export const LEVEL_LABEL: Record<Level, string> = {
  top: "Top",
  strong: "Strong",
  builder: "Builder",
  starting: "Getting started",
  newcomer: "Newcomer",
};
export const LEVEL_STEP: Record<Level, number> = {
  newcomer: 1,
  starting: 2,
  builder: 3,
  strong: 4,
  top: 5,
};
/** Level bands in BQ (Builder Quotient, out of 10). */
export const LEVEL_RANGE: Record<Level, string> = {
  top: "BQ 9+",
  strong: "BQ 8–9",
  builder: "BQ 6–8",
  starting: "BQ 4–6",
  newcomer: "below BQ 4",
};
export const LEVEL_ORDER: Level[] = [
  "top",
  "strong",
  "builder",
  "starting",
  "newcomer",
];

/** Pixel system: names, the sprite and tint for each level, and a one-ink ramp for charts. */
export const LEVEL_NAME: Record<Level, string> = LEVEL_LABEL;
export const LEVEL_TINT: Record<Level, string> = {
  top: "#fff3a0",
  strong: "#ffd7bd",
  builder: "#ffd3d0",
  starting: "#c9f2d9",
  newcomer: "#ececea",
};
export const LEVEL_RAMP: Record<Level, string> = {
  newcomer: "#e3e3df",
  starting: "#bdbdb6",
  builder: "#8a8a84",
  strong: "#55555f",
  top: "#131316",
};
export const LEVEL_BAND: Record<Level, string> = {
  top: "BQ 9 and up",
  strong: "BQ 8 to 9",
  builder: "BQ 6 to 8",
  starting: "BQ 4 to 6",
  newcomer: "BQ under 4",
};
/** The BQ each level starts at, lowest first. */
export const LEVEL_FLOOR: [Level, number][] = [
  ["newcomer", 0],
  ["starting", 4],
  ["builder", 6],
  ["strong", 8],
  ["top", 9],
];
/** The next level up and how far it is, or null at the top. */
export function nextLevel(
  bq: number,
): { level: Level; at: number; gap: number; from: number } | null {
  for (let i = 0; i < LEVEL_FLOOR.length - 1; i++)
    if (bq < LEVEL_FLOOR[i + 1][1])
      return {
        level: LEVEL_FLOOR[i + 1][0],
        at: LEVEL_FLOOR[i + 1][1],
        gap: Math.round((LEVEL_FLOOR[i + 1][1] - bq) * 10) / 10,
        from: LEVEL_FLOOR[i][1],
      };
  return null;
}
/** "top 3%": rank as a share of the board, rounded up so #1 of 301 reads top 1%. */
export const topPct = (rank: number, of: number) =>
  Math.max(1, Math.ceil((rank / of) * 100));

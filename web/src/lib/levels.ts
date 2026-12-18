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

export const REPO = "https://github.com/apneduniya/builders-of-tiu";
/** GitHub's own page of the issues picked for a first contribution. */
export const FIRST_ISSUES = `${REPO}/contribute`;

/** From here the number helps; a smaller one tells people nobody has starred it. */
const SHOW_FROM = 10;

/** "128", "1.2k", or null while the count is too small to show. */
export function starCount(stars: number | null): string | null {
  if (stars === null || stars < SHOW_FROM) return null;
  if (stars < 1000) return String(stars);
  // down, never up: 1,990 isn't 2k yet
  const k = Math.floor(stars / 100) / 10;
  return `${k >= 100 ? Math.floor(k) : k}k`;
}

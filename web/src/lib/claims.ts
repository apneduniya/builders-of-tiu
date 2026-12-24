// Claimed profiles (docs/specs/claim-profile.md). Off until the GitHub OAuth app exists:
// build with NEXT_PUBLIC_CLAIMS=1 to show the claim buttons, settings link and header avatar.
export const CLAIMS = process.env.NEXT_PUBLIC_CLAIMS === "1";
/** GitHub App install page for verified private work (Tier 2, ADR 0008), or null when the app isn't set up. */
export const APP_INSTALL_URL = process.env.NEXT_PUBLIC_GITHUB_APP_SLUG
  ? `https://github.com/apps/${process.env.NEXT_PUBLIC_GITHUB_APP_SLUG}/installations/new`
  : null;
export {
  COLLEGE,
  DEPARTMENTS,
  finalYearClass,
  isTiu,
  MAX_PINS,
  yearFromClass,
} from "@pipeline/claims-shared";

/** Graduating years offered in the pickers: recent graduates to this year's first years (5-year courses too). */
export function classOptions(now = Date.now()): number[] {
  const y = new Date(now).getUTCFullYear();
  return Array.from({ length: 12 }, (_, i) => y + 5 - i);
}

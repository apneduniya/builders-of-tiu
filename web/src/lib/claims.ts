// Claimed profiles (docs/specs/claim-profile.md). Off until the GitHub OAuth app exists:
// build with NEXT_PUBLIC_CLAIMS=1 to show the claim buttons, settings link and header avatar.
export const CLAIMS = process.env.NEXT_PUBLIC_CLAIMS === "1";
export {
  DEPARTMENTS,
  finalYearClass,
  yearFromClass,
} from "@pipeline/claims-shared";

/** Graduating years offered in the pickers: recent graduates to this year's first years (5-year courses too). */
export function classOptions(now = Date.now()): number[] {
  const y = new Date(now).getUTCFullYear();
  return Array.from({ length: 12 }, (_, i) => y + 5 - i);
}

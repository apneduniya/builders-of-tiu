// Whether to show the "Link LeetCode" nudge (issue #109). The dismissal lives in the device store, keyed by profile id;
// a linked account hides the nudge on its own.

/** Shows only for a signed-in member who hasn't linked LeetCode and hasn't dismissed it on this browser. */
export function shouldShowLeetCodeNudge(
  me: { personId: string; leetcode: string | null } | null | undefined,
  dismissed: readonly string[],
): boolean {
  if (!me || me.leetcode) return false;
  return !dismissed.includes(me.personId);
}

"use client";

import { useCallback } from "react";
import { shouldShowLeetCodeNudge } from "@/lib/leetcode-nudge";
import { dismissLeetCodeNudge, useDevice } from "@/lib/store";

export type NudgeMe = { personId: string; leetcode: string | null };

/** Whether to show the "Link LeetCode" nudge for this member, and to dismiss it for good on this browser. */
export function useLeetCodeNudge(me: NudgeMe | null | undefined) {
  const dismissed = useDevice((s) => s.dismissedLeetCode);
  const dismiss = useCallback(() => {
    if (me) dismissLeetCodeNudge(me.personId);
  }, [me]);
  return { show: shouldShowLeetCodeNudge(me, dismissed), dismiss };
}

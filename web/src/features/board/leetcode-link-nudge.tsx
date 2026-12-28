"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { useLeetCodeNudge } from "@/hooks/use-leetcode-nudge";
import { useSessionId } from "@/hooks/use-session";
import { meQuery } from "@/lib/query";

/**
 * On the LeetCode board, a signed-in member who hasn't linked LeetCode gets one row in the board's own shape, leading
 * straight to the LeetCode part of settings (issue #109). Gone for good once linked or dismissed; nothing is shown
 * until meQuery has answered, so the row never flashes.
 */
export function LeetCodeLinkNudge() {
  const signedIn = useSessionId();
  const { data: me } = useQuery({ ...meQuery, enabled: !!signedIn });
  const { show, dismiss } = useLeetCodeNudge(signedIn ? me : null);
  if (!show) return null;
  return (
    <div className="px-lcnudge" data-lc-nudge>
      <span className="px-lcnudge-mark" aria-hidden>
        <PixelMark name="leetcode" size={18} />
      </span>
      <p className="px-lcnudge-say">
        You&apos;re not on this board yet.{" "}
        <Link href="/me#leetcode">Link LeetCode</Link>
      </p>
      <button type="button" className="px-lcnudge-x" onClick={dismiss}>
        Not now
      </button>
    </div>
  );
}

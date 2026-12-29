"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { useSessionId } from "@/hooks/use-session";
import { notOnLeetCode } from "@/lib/not-on-leetcode";
import { meQuery, personQuery } from "@/lib/query";

const TO = "/me#leetcode";

/**
 * On the LeetCode board, for someone signed in whom it doesn't have: the hero's offer to connect, asking for LeetCode
 * instead (board-page.tsx). It comes once we know, as the last line there, so it moves nothing; and it goes once they link.
 */
export function LinkLeetCode() {
  const id = useSessionId();
  // the header has asked for this too (account.tsx)
  const { data: listed } = useQuery({
    ...personQuery(id ?? ""),
    enabled: !!id,
  });
  const maybe = notOnLeetCode(listed);
  // what they linked a minute ago isn't on the board yet
  const { data: me } = useQuery({ ...meQuery, enabled: !!id && maybe });
  if (!id || !maybe || !me || me.leetcode) return null;
  return (
    <>
      <p className="px-claimlink">
        On LeetCode? <Link href={TO}>Link your account</Link> to get on this
        board.
      </p>
      <p className="px-join mine">
        <Link href={TO} className="px-btn dark">
          <PixelMark name="leetcode" size={18} />
          Link LeetCode
        </Link>
      </p>
    </>
  );
}

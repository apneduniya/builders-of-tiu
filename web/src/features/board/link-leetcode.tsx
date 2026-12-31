"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { useSessionId } from "@/hooks/use-session";
import { notOnLeetCode } from "@/lib/not-on-leetcode";
import { meQuery, personQuery } from "@/lib/query";

/**
 * On the LeetCode board, for someone signed in whom it doesn't have: the hero's button, asking for LeetCode
 * instead (board-page.tsx), on every width. It comes once we know, last in the hero, so it moves nothing; and it goes once they link.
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
    <p className="px-join mine">
      <Link href="/me#leetcode" className="px-btn dark">
        <PixelMark name="leetcode" size={18} />
        Link LeetCode
      </Link>
    </p>
  );
}

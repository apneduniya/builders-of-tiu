"use client";

import { Pencil, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { MeButton } from "@/features/profile/me-button";
import { useSessionId } from "@/hooks/use-session";
import { CLAIMS } from "@/lib/claims";

/** Profile header action: Claim (unclaimed), Edit profile (the signed-in owner), or nothing (claimed by someone else). */
export function ProfileActions({
  id,
  claimed,
}: {
  id: string;
  claimed: boolean;
}) {
  const me = useSessionId();
  if (!CLAIMS) return <MeButton id={id} />;
  if (me === id)
    return (
      <Link href="/me" className="px-btn dark">
        <Pencil size={16} aria-hidden />
        Edit profile
      </Link>
    );
  if (claimed) return null;
  return (
    <Link href={`/claim/${id}`} className="px-btn dark">
      <UserRoundCheck size={16} aria-hidden />
      Claim profile
    </Link>
  );
}

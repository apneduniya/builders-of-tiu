"use client";

import { Pencil, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
      <Button asChild variant="outline" size="sm">
        <Link href="/me">
          <Pencil aria-hidden />
          Edit profile
        </Link>
      </Button>
    );
  if (claimed) return null;
  return (
    <Button asChild variant="outline" size="sm">
      <Link href={`/claim/${id}`}>
        <UserRoundCheck aria-hidden />
        Claim profile
      </Link>
    </Button>
  );
}

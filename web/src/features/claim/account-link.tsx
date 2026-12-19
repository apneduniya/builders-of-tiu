"use client";

import { CircleUserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { useSessionId } from "@/hooks/use-session";
import { asset } from "@/lib/base";
import { CLAIMS } from "@/lib/claims";

/** Header avatar for a signed-in owner, linking to their settings. Nothing when signed out. */
export function AccountLink() {
  const me = useSessionId();
  const [broken, setBroken] = useState(false);
  if (!CLAIMS) return null;
  if (!me)
    return (
      <Link href="/me" className="px-chip acct" aria-label="Manage profile">
        <span className="lg">Manage profile</span>
        <span className="sm">
          <PixelSprite name="user" size={18} />
        </span>
      </Link>
    );
  return (
    <Link
      href="/me"
      aria-label="Your profile settings"
      className="ml-1 grid size-10 place-items-center rounded-full"
    >
      {broken ? (
        <CircleUserRound
          size={22}
          className="text-muted-foreground"
          aria-hidden
        />
      ) : (
        // biome-ignore lint/performance/noImgElement: static export, pre-sized WebP
        <img
          src={asset(`/avatars/${me}-96.webp`)}
          alt=""
          width={28}
          height={28}
          onError={() => setBroken(true)}
          className="size-7 rounded-full ring-1 ring-black/5 dark:ring-white/10"
        />
      )}
    </Link>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { useSessionId } from "@/hooks/use-session";
import { asset } from "@/lib/base";
import { CLAIMS } from "@/lib/claims";
import { CONNECT } from "./connect";

/** The header's account button: "Connect GitHub", or the signed-in owner's photo, linking to their settings. */
export function AccountLink() {
  const me = useSessionId();
  // whose photo failed, so signing in as someone else tries theirs
  const [broken, setBroken] = useState<string | null>(null);
  if (!CLAIMS) return null;
  if (!me)
    return (
      <a href={CONNECT} className="px-connect" aria-label="Connect GitHub">
        <PixelMark name="github" size={18} />
        <span className="lg">Connect GitHub</span>
      </a>
    );
  return (
    <Link href="/me" aria-label="Manage your profile" className="px-me">
      {broken === me ? (
        <PixelSprite name="user" size={18} />
      ) : (
        // biome-ignore lint/performance/noImgElement: static export, pre-sized WebP
        <img
          src={asset(`/avatars/${me}-96.webp`)}
          alt=""
          width={40}
          height={40}
          onError={() => setBroken(me)}
        />
      )}
    </Link>
  );
}

"use client";

import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { BASE } from "@/lib/base";
import { shareLink } from "@/lib/share";
import { sharedLink } from "@/lib/shared-link";

export function ShareButton({
  title,
  text,
  path,
}: {
  title: string;
  text: string;
  /** another page than the one the button is on */
  path?: string;
}) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  return (
    <button
      type="button"
      className="px-btn share"
      onClick={async () => {
        const url = sharedLink(
          path
            ? `${window.location.origin}${BASE}${path}`
            : window.location.href,
        );
        const done = await shareLink({ title, text, url });
        if (done === "shared" || done === "closed") return;
        setCopied(done === "copied" ? "ok" : "failed");
        setTimeout(() => setCopied(null), 1800);
      }}
    >
      <PixelSprite
        name={copied === "ok" ? "check" : "share"}
        size={18}
        animate
      />
      <span aria-live="polite">
        {copied === "ok"
          ? "Copied"
          : copied === "failed"
            ? "Couldn't copy"
            : "Share"}
      </span>
    </button>
  );
}

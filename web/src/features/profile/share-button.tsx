"use client";

import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";

export function ShareButton({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  return (
    <button
      type="button"
      className="px-btn share"
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) {
          try {
            await navigator.share({ title, text, url });
            return;
          } catch {
            /* dismissed: fall through to copy */
          }
        }
        try {
          if (!navigator.clipboard) throw new Error("no clipboard");
          await navigator.clipboard.writeText(url);
          setCopied("ok");
        } catch {
          setCopied("failed");
        }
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

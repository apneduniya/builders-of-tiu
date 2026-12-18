"use client";

import { useState } from "react";
import { Share } from "reicon-react";
import { Button } from "@/components/ui/button";

export function ShareButton({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  return (
    <Button
      variant="outline"
      size="sm"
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
      <Share size={15} aria-hidden />
      <span aria-live="polite">
        {copied === "ok"
          ? "Link copied"
          : copied === "failed"
            ? "Couldn't copy"
            : "Share"}
      </span>
    </Button>
  );
}

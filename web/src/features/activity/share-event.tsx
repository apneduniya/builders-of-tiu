"use client";

import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { BASE } from "@/lib/base";
import { sharedLink } from "@/lib/shared-link";

/**
 * Share one feed event: its own page (/u/<person>/e/<id>/), whose preview card says what they did. The phone share
 * sheet where there is one, else the link is copied. Icon only: the row already says what is being shared.
 */
export function ShareEvent({
  person,
  id,
  text,
  labelled = false,
}: {
  person: string;
  id: string;
  text: string;
  /** the event's own page: a full "Share" button, the page's main action; rows use the quiet icon */
  labelled?: boolean;
}) {
  const [state, setState] = useState<"copied" | "failed" | null>(null);
  return (
    <button
      type="button"
      className={labelled ? "px-btn" : "px-fd-share"}
      data-state={state ?? undefined}
      aria-label={labelled ? undefined : `Share: ${text}`}
      onClick={async () => {
        const url = sharedLink(
          `${window.location.origin}${BASE}/u/${person}/e/${id}/`,
        );
        if (navigator.share) {
          try {
            await navigator.share({ title: text, text, url });
            return;
          } catch {
            /* dismissed: fall through to copy */
          }
        }
        try {
          if (!navigator.clipboard) throw new Error("no clipboard");
          await navigator.clipboard.writeText(url);
          setState("copied");
        } catch {
          setState("failed");
        }
        setTimeout(() => setState(null), 1600);
      }}
    >
      <PixelSprite
        name={state === "copied" ? "check" : "share"}
        size={labelled ? 18 : 12}
      />
      <span className="px-fd-share-t" aria-live="polite">
        {state === "copied"
          ? "Link copied"
          : state === "failed"
            ? "Couldn't copy"
            : labelled
              ? "Share"
              : ""}
      </span>
    </button>
  );
}

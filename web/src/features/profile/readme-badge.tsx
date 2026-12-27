"use client";

import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { asset } from "@/lib/base";
import "./readme-badge.css";

/** The badge as it will look, the code for it, and one button to copy that. */
export function ReadmeBadge({
  id,
  line,
  snippet,
}: {
  id: string;
  line: string;
  snippet: string;
}) {
  return (
    <div className="px-bdg">
      {/* biome-ignore lint/performance/noImgElement: a static file, already the right size */}
      <img
        src={asset(`/u/${id}/badge.png`)}
        alt={`Badge: ${line}, Builders of TIU`}
        width={260}
        height={60}
        loading="lazy"
      />
      <CopyLine text={snippet} what="code" />
    </div>
  );
}

/** Something to paste elsewhere, on one line, and the button that copies it. */
export function CopyLine({
  text,
  what,
}: {
  text: string;
  what: "code" | "link";
}) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  return (
    <>
      <code>{text}</code>
      <button
        type="button"
        className="px-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied("ok");
          } catch {
            setCopied("failed");
          }
          setTimeout(() => setCopied(null), 2400);
        }}
      >
        <PixelSprite
          name={copied === "ok" ? "check" : "copy"}
          size={18}
          animate
        />
        <span aria-live="polite">
          {copied === "ok"
            ? "Copied"
            : copied === "failed"
              ? `Select the ${what} to copy`
              : `Copy ${what}`}
        </span>
      </button>
    </>
  );
}

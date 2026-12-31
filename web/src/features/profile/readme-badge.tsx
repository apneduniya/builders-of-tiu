"use client";

import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { asset } from "@/lib/base";
import "./readme-badge.css";

/** The badge as it will look, the code for it, and one button to copy that. */
export function ReadmeBadge({
  page,
  line,
  snippet,
}: {
  page: `/u/${string}`;
  line: string;
  snippet: string;
}) {
  return (
    <div className="px-bdg">
      <Badge page={page} line={line} />
      <CopyLine text={snippet} what="code" />
    </div>
  );
}

/** The same without its code, for the moment someone has just earned it: the welcome, and a project's page for its maker.
 *  One plate: the badge, and a copy icon as its last
 *  cell, as pkg.go.dev and Vercel end theirs. What it is for is said above it, never in the button. */
export function BadgeToCopy({
  page,
  line,
  snippet,
}: {
  page: `/u/${string}`;
  line: string;
  snippet: string;
}) {
  const { copied, copy } = useCopy(snippet);
  return (
    <div className="px-bdg-take">
      <Badge page={page} line={line} />
      <button type="button" onClick={copy} data-said={copied ?? undefined}>
        <PixelSprite
          name={
            copied === "ok" ? "check" : copied === "failed" ? "alert" : "copy"
          }
          size={24}
          animate
        />
        {/* the button's name, seen when it is pointed at, and what to do next once it is pressed: a finger can't point */}
        <span className="tip" aria-live="polite">
          {copied === "ok"
            ? "Copied. Paste it in your README"
            : copied === "failed"
              ? "Couldn't copy"
              : "Copy badge code"}
        </span>
      </button>
    </div>
  );
}

/** `page`: what it leads to, which has its picture. */
const Badge = ({ page, line }: { page: `/u/${string}`; line: string }) => (
  // biome-ignore lint/performance/noImgElement: a static file, already the right size
  <img
    src={asset(`${page}/badge.png`)}
    alt={`Badge: ${line}, Builders of TIU`}
    width={260}
    height={60}
    loading="lazy"
  />
);

function useCopy(text: string) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
    setTimeout(() => setCopied(null), 2400);
  };
  return { copied, copy };
}

/** Something to paste elsewhere, on one line, and the button that copies it. */
export function CopyLine({
  text,
  what,
}: {
  text: string;
  what: "code" | "link";
}) {
  const { copied, copy } = useCopy(text);
  return (
    <>
      <code>{text}</code>
      <button type="button" className="px-btn" onClick={copy}>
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

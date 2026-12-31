"use client";

import { type ReactNode, useState } from "react";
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

/** The same without its code, for the moment someone has just earned it: the welcome, and a project's page for its maker. */
export function BadgeToCopy({
  page,
  line,
  snippet,
  children,
}: {
  page: `/u/${string}`;
  line: string;
  snippet: string;
  /** one more button, after Copy */
  children?: ReactNode;
}) {
  return (
    <div className="px-bdg take">
      <Badge page={page} line={line} />
      <div className="do">
        <CopyButton
          text={snippet}
          label="Copy for README"
          failed="Couldn't copy"
        />
        {children}
      </div>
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

/** Something to paste elsewhere, on one line, and the button that copies it. */
export function CopyLine({
  text,
  what,
}: {
  text: string;
  what: "code" | "link";
}) {
  return (
    <>
      <code>{text}</code>
      <CopyButton
        text={text}
        label={`Copy ${what}`}
        failed={`Select the ${what} to copy`}
      />
    </>
  );
}

function CopyButton({
  text,
  label,
  failed,
}: {
  text: string;
  label: string;
  /** when the browser won't copy */
  failed: string;
}) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  return (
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
        {copied === "ok" ? "Copied" : copied === "failed" ? failed : label}
      </span>
    </button>
  );
}

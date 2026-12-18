"use client";

import { useSearchParams } from "next/navigation";

/** Why someone landed back on the consent page. */
export function ConsentNotice() {
  const q = useSearchParams();
  const msg =
    q.get("adult") === "missing"
      ? "Tick the box to confirm you're 18 or older, then continue."
      : q.get("from") === "signin"
        ? "This profile isn't claimed yet. Claim it first to manage it."
        : null;
  if (!msg) return null;
  return (
    <output className="mt-5 block rounded-lg bg-muted px-4 py-3 text-sm">
      {msg}
    </output>
  );
}

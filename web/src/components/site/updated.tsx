"use client";

import { useSyncExternalStore } from "react";
import { clock, nextUpdate, updatedLabel } from "@/lib/updates";

const onReturn = (f: () => void) => {
  document.addEventListener("visibilitychange", f);
  return () => document.removeEventListener("visibilitychange", f);
};

/**
 * "Updated 24 Dec, 12:24 pm · next around 5:15 pm". The page is a file, so the next time is worked out when it is built
 * and again in the browser: if a sync was missed, it names the one after instead of a time that has passed.
 */
export function Updated({ at }: { at: number }) {
  const next = useSyncExternalStore(
    onReturn,
    () => clock(nextUpdate(at, Date.now())),
    () => clock(nextUpdate(at, at)),
  );
  return (
    <>
      <span className="px-nw">Updated {updatedLabel(at)}</span>
      <span className="px-kick-dot">{" · "}</span>
      <span className="px-nw">next around {next}</span>
    </>
  );
}

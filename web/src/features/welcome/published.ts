"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { versionQuery } from "@/lib/query";

/**
 * Loads the address again once its page is published. The 404 stands in for it until then (just-joined.tsx), and isn't
 * drawn from a release, so freshness.tsx has nothing to compare. Asked on arrival, and each time a release goes live.
 */
export function usePublished(expected: boolean) {
  const { data: version } = useQuery(versionQuery);
  useEffect(() => {
    if (!expected) return;
    const stop = new AbortController();
    const path = location.pathname;
    fetch(path, { cache: "no-store", signal: stop.signal })
      .then((r) => {
        // someone who was taken off is sent to the board instead
        if (!r.ok || r.redirected || stop.signal.aborted) return;
        // once for each release, so a page that can't be had never goes round in circles
        const key = `published:${path}`;
        if (sessionStorage.getItem(key) === `${version}`) return;
        sessionStorage.setItem(key, `${version}`);
        location.reload();
      })
      .catch(() => undefined);
    return () => stop.abort();
  }, [expected, version]);
}

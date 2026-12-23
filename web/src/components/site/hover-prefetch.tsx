"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Loads a page when someone points at, touches or tabs to a link to it, once per path (after dusk.bot's site.js).
 * Board rows, the podium and the activity list link to profiles with `prefetch={false}`, because 300 rows prefetching
 * as they scroll by would be wasteful; this fetches only the one a visitor is about to open. One listener for the whole
 * page, so rows still hydrate no JavaScript of their own.
 */
export function HoverPrefetch() {
  const router = useRouter();
  useEffect(() => {
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (conn?.saveData) return;
    const done = new Set<string>();
    const warm = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if (
        a.origin !== location.origin ||
        a.target ||
        a.hasAttribute("download")
      )
        return;
      if (/\.[a-z0-9]{1,5}$/i.test(a.pathname)) return; // files: the RSS feed, images
      if (a.pathname.startsWith("/api/")) return; // starts a sign-in, not a page
      const href = a.pathname + a.search;
      if (a.pathname === location.pathname || done.has(href)) return;
      done.add(href);
      router.prefetch(href as Route); // any same-site path a link on the page points at
    };
    const opts = { passive: true, capture: true } as const;
    document.addEventListener("pointerover", warm, opts);
    document.addEventListener("touchstart", warm, opts);
    document.addEventListener("focusin", warm, opts);
    return () => {
      document.removeEventListener("pointerover", warm, opts);
      document.removeEventListener("touchstart", warm, opts);
      document.removeEventListener("focusin", warm, opts);
    };
  }, [router]);
  return null;
}

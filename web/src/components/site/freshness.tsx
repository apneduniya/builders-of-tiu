"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  claimIndexQuery,
  meQuery,
  searchQuery,
  versionQuery,
} from "@/lib/query";
import { syncSession, usePage } from "@/lib/store";

const RELOADED = "standings:reloaded";
const JUST_BACK = 10_000;

/** Would a reload take something away: a form, an open dialog, a run, typing, or rows the first load doesn't draw? */
const busy = (path: string) =>
  /^\/(me|claim)(\/|$)/.test(path) ||
  !!document.querySelector(
    '[role="dialog"], [popover]:popover-open, [data-state="play"], [data-state="pause"]',
  ) ||
  document.querySelectorAll("[data-board-list]").length > 1 ||
  !!document.activeElement?.matches(
    "input, textarea, select, [contenteditable]",
  );

/**
 * Keeps an open tab in step with the site. The site is published again four times a day, and within the hour of someone
 * claiming their profile, so a tab left open (or a page brought back with Back) could show yesterday's home page beside
 * today's activity. On return to a tab with a newer build live, the page reloads if that costs the visitor nothing;
 * otherwise the next link they follow is a full load. It never reloads under someone who is reading.
 */
export function Freshness({ version }: { version: string }) {
  const path = usePathname();
  const client = useQueryClient();
  const { data: live } = useQuery(versionQuery(version));
  const outdated = live !== version;
  const back = useRef(Number.NEGATIVE_INFINITY);

  useEffect(() => {
    const returned = () => {
      if (document.hidden) return;
      back.current = performance.now();
      syncSession();
    };
    // Back can bring a whole page back from memory, settings included, without loading anything
    const shown = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      returned();
      for (const q of [versionQuery(version), meQuery, claimIndexQuery])
        void client.invalidateQueries({ queryKey: q.queryKey });
    };
    // they have started doing something, so leave the page alone
    const acted = () => {
      back.current = Number.NEGATIVE_INFINITY;
    };
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("focus", syncSession);
    window.addEventListener("pageshow", shown);
    const acts = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    for (const a of acts) window.addEventListener(a, acted, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("focus", syncSession);
      window.removeEventListener("pageshow", shown);
      for (const a of acts) window.removeEventListener(a, acted);
    };
  }, [client, version]);

  useEffect(() => {
    usePage.setState({ outdated });
    if (!outdated) return;
    // search leads to other pages, which will come from the new build, so its list should too
    void client.invalidateQueries({ queryKey: searchQuery.queryKey });
    if (performance.now() - back.current < JUST_BACK && !busy(path)) {
      try {
        // once per page and build: if the network still hands out the old page, don't go round in circles
        const mark = `${path} ${live}`;
        if (sessionStorage.getItem(RELOADED) !== mark) {
          sessionStorage.setItem(RELOADED, mark);
          window.location.reload();
          return;
        }
      } catch {}
    }
    // Before React's router sees the click, so the browser follows the link itself and loads the new build.
    const follow = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.origin !== location.origin)
        return;
      if (a.pathname === location.pathname && a.hash) return;
      e.stopImmediatePropagation();
    };
    window.addEventListener("click", follow, true);
    return () => window.removeEventListener("click", follow, true);
  }, [outdated, live, path, client]);

  return null;
}

"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useEffect, useRef } from "react";
import { InPlace } from "@/components/site/in-place";
import { useLive } from "@/hooks/use-live";
import { CODE } from "@/lib/code";
import {
  askLive,
  claimIndexQuery,
  feedKeysQuery,
  feedQuery,
  meQuery,
  newQuery,
  rowsQuery,
  searchQuery,
  versionQuery,
} from "@/lib/query";
import { syncSession, usePage } from "@/lib/store";

/** Would new numbers get in the way: a form, an open dialog, a run, typing? */
const busy = (path: string) =>
  /^\/(me|claim)(\/|$)/.test(path) ||
  !!document.querySelector(
    '[role="dialog"], [popover]:popover-open, [data-state="play"], [data-state="pause"]',
  ) ||
  !!document.activeElement?.matches(
    "input:not([type=radio], [type=checkbox]), textarea, select, [contenteditable]",
  );

/** The first ask is spread out, so a full house of tabs doesn't ask in the same instant. The rest are for a page that was
 *  being drawn just as the release came in. */
const FIRST = 1_500;
const AGAIN = [2_000, 4_000, 8_000];
const LATER = 5_000;

/**
 * Keeps an open tab in step with the site (ADR 0015). When a newer release is live, the page asks for itself again and the
 * new numbers take their places: no reload, no scroll, and never in the middle of something. The lists the browser fetched
 * on its own are fetched again with it, so they never disagree with the page. If the page can't catch up, the next link is
 * a full load.
 *
 * Next has its own answer to a refresh that fails, or that comes from newer code: it loads the whole page again, under
 * whoever is reading. So something small is asked first. No answer: the connection is gone, and the page waits for it. Newer
 * code: only a full load can bring that, and it waits for the next link.
 */
export function Freshness({ version }: { version: string }) {
  const path = usePathname();
  const router = useRouter();
  const client = useQueryClient();
  const { data: live } = useQuery(versionQuery(version));
  const outdated = live !== version;
  useLive(version);

  useEffect(() => {
    const returned = () => {
      if (!document.hidden) syncSession();
    };
    // Back can bring a whole page back from memory, settings included, without loading anything
    const shown = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      returned();
      for (const q of [versionQuery(version), meQuery, claimIndexQuery])
        void client.invalidateQueries({ queryKey: q.queryKey });
    };
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("focus", syncSession);
    window.addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("focus", syncSession);
      window.removeEventListener("pageshow", shown);
    };
  }, [client, version]);

  // the page has caught up: what the browser fetched for the old one goes with it
  const drawn = useRef(version);
  useEffect(() => {
    if (drawn.current === version) return;
    drawn.current = version;
    for (const q of [
      rowsQuery("github"),
      rowsQuery("leetcode"),
      searchQuery,
      feedKeysQuery,
      feedQuery,
      claimIndexQuery,
      newQuery,
    ])
      void client.invalidateQueries({ queryKey: q.queryKey });
  }, [client, version]);

  useEffect(() => {
    usePage.setState({ outdated });
    if (!outdated) return;
    let asked = 0;
    let gone = false;
    let timer: ReturnType<typeof setTimeout>;
    const later = (ms: number) => {
      timer = setTimeout(ask, ms);
    };
    const ask = async () => {
      if (document.hidden || busy(path)) return later(LATER);
      const live = await askLive().catch(() => null);
      if (gone) return;
      if (!live) return later(LATER);
      if (live.code && live.code !== CODE) return;
      startTransition(() => router.refresh());
      const wait = AGAIN[asked++];
      if (wait) later(wait);
    };
    later(Math.random() * FIRST);
    // Before React's router sees the click, so the browser follows the link itself and loads the new release.
    const follow = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.origin !== location.origin)
        return;
      if (a.pathname === location.pathname && a.hash) return;
      e.stopImmediatePropagation();
    };
    window.addEventListener("click", follow, true);
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener("click", follow, true);
    };
  }, [outdated, path, router]);

  // the rows past the first 50 come on their own and look after themselves (features/board/board.tsx)
  return <InPlace of={version} where="#board-list, .px-figs, .px-glance" />;
}

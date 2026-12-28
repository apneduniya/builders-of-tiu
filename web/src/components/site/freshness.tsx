"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { useLive } from "@/hooks/use-live";
import { CODE } from "@/lib/code";
import { askPage, handOver } from "@/lib/page-data";
import {
  anyPerson,
  askLive,
  claimIndexQuery,
  feedKeysQuery,
  feedQuery,
  meQuery,
  newQuery,
  pagesQuery,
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
 *  being drawn just as the release came in, and count from its answer: one that takes long is never asked for twice. */
const FIRST = 1_500;
const AGAIN = [2_000, 4_000, 8_000];
const LATER = 5_000;

/**
 * Keeps an open tab in step with the site (ADR 0015). When a newer release is live, the page asks for itself again and the
 * new numbers take their places: no reload, no scroll, and never in the middle of something. A profile asks only when the
 * release changed something on it. The lists the browser fetched
 * on its own are fetched again with it, so they never disagree with the page. If the page can't catch up, the next link is
 * a full load.
 *
 * Next has its own answer to a refresh that fails, or that comes from newer code: it loads the whole page again, under
 * whoever is reading. So something small is asked first. No answer: the connection is gone, and the page waits for it. Newer
 * code: only a full load can bring that, and it waits for the next link. Then the page's data, which Next gets once all of it
 * is here (lib/page-data.ts).
 */
export function Freshness() {
  const path = usePathname();
  const router = useRouter();
  const client = useQueryClient();
  const drawn = usePage((s) => s.drawn);
  const { data: live } = useQuery(versionQuery);
  const behind = !!drawn && !!live && live !== drawn.version;
  const own = drawn?.id;
  const [drawing, draw] = useTransition();
  const still = useRef(false);
  const { data: pages } = useQuery({
    ...pagesQuery(live),
    enabled: behind && !!own,
  });
  const outdated =
    behind && (own ? !!pages && pages[own] !== drawn.stamp : true);
  /** nothing left to find out about this release */
  const settled = !!live && !outdated && !(behind && own && !pages);
  useLive();

  useEffect(() => {
    const returned = () => {
      if (!document.hidden) syncSession();
    };
    // Back can bring a whole page back from memory, settings included, without loading anything
    const shown = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      returned();
      for (const q of [versionQuery, meQuery, anyPerson, claimIndexQuery])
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
  }, [client]);

  // the page has caught up: what the browser fetched for the release before goes with it
  const at = useRef("");
  useEffect(() => {
    if (!settled || at.current === live) return;
    const first = !at.current;
    at.current = live;
    if (first) return;
    for (const q of [
      rowsQuery("github"),
      rowsQuery("leetcode"),
      searchQuery,
      feedKeysQuery,
      feedQuery,
      anyPerson,
      claimIndexQuery,
      newQuery,
    ])
      void client.invalidateQueries({ queryKey: q.queryKey });
  }, [client, live, settled]);

  // a slow phone can take longer to draw the answer than the wait before asking again
  useEffect(() => {
    still.current = drawing;
  }, [drawing]);

  useEffect(() => {
    usePage.setState({ outdated });
    if (!outdated) return;
    let of = "";
    let asked = 0; // for that release
    let missed = 0;
    let gone = false;
    let timer: ReturnType<typeof setTimeout> | undefined; // none while an ask is on its way
    const later = (ms: number) => {
      timer = setTimeout(ask, ms);
    };
    const ask = async () => {
      timer = undefined;
      if (document.hidden || busy(path) || still.current) return later(LATER);
      const live = await askLive().catch(() => null);
      if (gone) return;
      if (!live) return later(LATER);
      if (live.code && live.code !== CODE) return;
      // the page can be ahead of what the tab has heard: a release came between the two
      client.setQueryData(versionQuery.queryKey, (heard) =>
        live.version > (heard ?? "") ? live.version : heard,
      );
      if (live.version === usePage.getState().drawn?.version) return;
      if (live.version !== of) asked = 0;
      of = live.version;
      const page = await askPage().catch(() => null);
      if (gone) return;
      if (!page) return later(LATER * 2 ** Math.min(missed++, 4));
      missed = 0;
      // something was opened while it came, or Back is already on its way to another page
      if (busy(path) || page.path !== location.pathname) return later(LATER);
      handOver(page);
      draw(() => router.refresh());
      const wait = AGAIN[asked++];
      if (wait) later(wait);
    };
    later(Math.random() * FIRST);
    // the line is back, or someone looks again: the wait after a miss can be over
    const again = () => {
      if (!missed || !timer || document.hidden) return;
      missed = 0;
      clearTimeout(timer);
      later(Math.random() * FIRST);
    };
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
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
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("click", follow, true);
    };
  }, [client, outdated, path, router]);

  return null;
}

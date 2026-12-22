"use client";

import { useEffect } from "react";

/** Lines for the tab title while the visitor is on another tab (after dusk.bot's home page). Friendly, never a claim
 * about the board we can't back. */
const LINES = [
  "The board is still here",
  "Your commits miss you",
  "Someone is shipping right now",
  "One more pull request?",
  "The river is quiet without you",
  "Your streak is waiting",
  "The cat is still asleep",
  "Push it, then come back",
  "Back to the board?",
  "Ship something small today",
];

/**
 * Swaps the tab title for a short line while the tab is hidden, and puts the real one back on return. Skipped when the
 * tab was hidden by opening a link or download (a new tab, a GitHub link) in the last 1.5s, and when the page is being
 * left, so history and bookmarks keep the real title.
 */
export function AwayTitle() {
  useEffect(() => {
    let real: string | null = null;
    let last = -1;
    let clickedAt = 0;
    let leaving = false;
    const onClick = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("a[href]"))
        clickedAt = Date.now();
    };
    const restore = () => {
      if (real !== null && LINES.includes(document.title))
        document.title = real;
      real = null;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") return restore();
      if (leaving || Date.now() - clickedAt < 1500) return;
      let i = Math.floor(Math.random() * LINES.length);
      if (i === last) i = (i + 1) % LINES.length;
      last = i;
      real = document.title;
      document.title = LINES[i];
    };
    const onHide = () => {
      leaving = true;
      restore();
    };
    const onShow = () => {
      leaving = false;
      restore();
    };
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    window.addEventListener("pageshow", onShow);
    return () => {
      restore();
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
  return null;
}

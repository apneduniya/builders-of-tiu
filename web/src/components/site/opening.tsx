"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const MARK = "data-opening";
/** A page that takes longer than this isn't coming; the link looks normal again, so it can be pressed once more. */
const GIVE_UP = 15_000;

const clear = () => {
  for (const a of document.querySelectorAll(`[${MARK}]`))
    a.removeAttribute(MARK);
};

/**
 * Marks the link someone just followed until its page is there, so a press never looks lost on a slow connection. How it
 * looks belongs to the link (pixel.css, "opening"). One listener for the whole page, like hover-prefetch.tsx, so rows
 * still hydrate no JavaScript of their own.
 */
export function Opening() {
  const path = usePathname();
  useEffect(() => {
    let timer = 0;
    // on its way down: Next's links and an out-of-date page (freshness.tsx) both stop the click later on
    const follow = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download"))
        return;
      if (a.origin !== location.origin || a.pathname === location.pathname)
        return;
      clear();
      a.setAttribute(MARK, "");
      window.clearTimeout(timer);
      timer = window.setTimeout(clear, GIVE_UP);
    };
    window.addEventListener("click", follow, true);
    window.addEventListener("popstate", clear);
    // Back can bring the page back from memory just as it was left
    window.addEventListener("pageshow", clear);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("click", follow, true);
      window.removeEventListener("popstate", clear);
      window.removeEventListener("pageshow", clear);
    };
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the new page is there when the path has changed
  useEffect(clear, [path]);
  return null;
}

"use client";

import { useEffect } from "react";

/** Places a native popover under the button that opens it (above when there's no room), in every browser. */
export function AnchorPopover({ id }: { id: string }) {
  useEffect(() => {
    const pop = document.getElementById(id);
    const btn = document.querySelector<HTMLElement>(
      `[popovertarget="${CSS.escape(id)}"]`,
    );
    if (!pop || !btn) return;
    const place = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open") return;
      const r = btn.getBoundingClientRect();
      const h = pop.offsetHeight;
      // both are outlined 2px outside their box, so this leaves 6px between them
      const below = r.bottom + 10;
      pop.style.top = `${below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 10) : below}px`;
      // a button on the right half opens its popover leftwards, so the panel stays over the content it belongs to
      const w = pop.offsetWidth;
      const left =
        r.left + r.width / 2 > window.innerWidth / 2 ? r.right - w : r.left;
      pop.style.left = `${Math.max(8, Math.min(left, window.innerWidth - w - 8))}px`;
    };
    pop.addEventListener("toggle", place);
    return () => pop.removeEventListener("toggle", place);
  }, [id]);
  return null;
}

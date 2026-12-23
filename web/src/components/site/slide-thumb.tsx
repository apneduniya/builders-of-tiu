"use client";

import { useLayoutEffect, useRef } from "react";

type Last = { key: string; left: number; width: number };
/** where each group's thumb last was, so it can slide even when the tab is a new page */
const last = new Map<string, Last>();

/**
 * Slides a segmented control's ink thumb from the option you left to the one you chose. The thumb is the chosen
 * option's own `::before` (pixel.css .px-tabs), in the right place without a script; this only plays the move. It
 * stays still on a first visit and when you come from any other page.
 */
export function SlideThumb({
  group,
  active,
}: {
  group: string;
  active: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const on = ref.current?.parentElement?.querySelector<HTMLElement>(
      "a.on, label:has(:checked)",
    );
    if (!on) return;
    const { offsetLeft: left, offsetWidth: width } = on;
    const was = last.get(group);
    if (
      was &&
      was.key !== active &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const css = getComputedStyle(on);
      const from = {
        transform: `translateX(${was.left - left}px)`,
        width: `${was.width}px`,
      };
      const to = { transform: "none", width: `${width}px` };
      const opts = {
        pseudoElement: "::before",
        duration: Number.parseFloat(css.getPropertyValue("--px-t-slide")) * 1e3,
      };
      // the label turns white as the ink arrives under it, not before
      const rest = on.parentElement?.querySelector(
        "a:not(.on), label:not(:has(:checked))",
      );
      if (rest)
        on.animate(
          { color: [getComputedStyle(rest).color, css.color] },
          { duration: opts.duration * 0.6, easing: "ease-in" },
        );
      try {
        on.animate([from, to], {
          ...opts,
          easing: css.getPropertyValue("--px-spring").trim(),
        });
      } catch {
        on.animate([from, to], { ...opts, easing: "ease-out" }); // no linear() easing
      }
    }
    // Remembered only until the next option has drawn, so a direct switch slides, however slow the page swap, and
    // coming back later from another page doesn't.
    return () => {
      const mine = { key: active, left, width };
      last.set(group, mine);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (last.get(group) === mine) last.delete(group);
        }),
      );
    };
  }, [group, active]);
  return <span ref={ref} hidden />;
}

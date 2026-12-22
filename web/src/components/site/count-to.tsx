"use client";

import { useEffect, useRef, useState } from "react";

const MS = 380;

/**
 * A number that counts from its last value to the new one when it changes in place. Only for a figure that is the same
 * quantity before and after (how many students a filter leaves), never to dress up a number on load. Screen readers
 * get the final value once; reduced motion gets it at once.
 */
export function CountTo({ value, from }: { value: number; from?: number }) {
  const [now, setNow] = useState(from ?? value);
  const shown = useRef(from ?? value);
  useEffect(() => {
    const start = shown.current;
    if (start === value) return;
    const set = (n: number) => {
      shown.current = n;
      setNow(n);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      return set(value);
    const t0 = performance.now();
    let id = requestAnimationFrame(function tick(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / MS));
      set(Math.round(start + (value - start) * (1 - (1 - p) ** 4)));
      if (p < 1) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <>
      <span aria-hidden style={{ fontVariantNumeric: "tabular-nums" }}>
        {now}
      </span>
      <span className="px-sr">{value}</span>
    </>
  );
}

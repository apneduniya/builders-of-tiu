"use client";

import { useEffect, useRef, useState } from "react";
import { count } from "@/lib/figure";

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
    return count(start, value, MS, (n) => set(Math.round(n)));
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

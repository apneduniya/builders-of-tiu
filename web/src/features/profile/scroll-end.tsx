"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** A horizontal scroller that opens on its newest end (the latest weeks of a calendar). */
export function ScrollEnd({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, []);
  return (
    <section
      ref={ref}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard
      tabIndex={0}
      aria-label="Contribution calendar, scroll for earlier months"
      className={className}
    >
      {children}
    </section>
  );
}

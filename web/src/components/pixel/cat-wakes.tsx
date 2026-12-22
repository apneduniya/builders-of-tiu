"use client";

import { useEffect, useRef } from "react";

/** Brings the sleeping cat before it to life (cat-life.ts) once it is near the screen. Until then, and without scripts,
 * it stays a picture. */
export function CatWakes() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    const drawn = root?.previousElementSibling;
    if (!root || !(drawn instanceof HTMLElement)) return;
    let end: (() => void) | null = null;
    let gone = false;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        import("./cat-life")
          .then(({ wakeable }) => {
            if (!gone) end = wakeable(root, drawn);
          })
          .catch(() => {}); // offline: it sleeps on
      },
      { rootMargin: "200px" },
    );
    near.observe(drawn);
    return () => {
      gone = true;
      near.disconnect();
      end?.();
    };
  }, []);
  return <div ref={ref} className="px-cat-life" />;
}

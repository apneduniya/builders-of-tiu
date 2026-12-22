"use client";

import { useEffect, useRef } from "react";
import { drawHeart, N, REST } from "./heart-body";
import "./heart.css";

const rest = drawHeart(REST);

/**
 * A small pixel heart that lives in a line of text, in place of the word "love" (which screen readers still get). Drawn
 * at rest by the server; what makes it move loads when it comes near the screen.
 */
export function Heart() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    let end: (() => void) | null = null;
    let gone = false;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        import("./heart-life")
          .then(({ enliven }) => {
            if (!gone) end = enliven(svg);
          })
          .catch(() => {}); // offline: it stays a picture
      },
      { rootMargin: "300px" },
    );
    near.observe(svg);
    return () => {
      gone = true;
      near.disconnect();
      end?.();
    };
  }, []);
  return (
    <>
      <span className="px-sr">love</span>
      <svg
        ref={ref}
        className="px-heart"
        viewBox={`0 0 ${N} ${N}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
        focusable="false"
      >
        <path fill="currentColor" d={rest.body} />
        <path fill="#fff" d={rest.eyes} />
      </svg>
    </>
  );
}

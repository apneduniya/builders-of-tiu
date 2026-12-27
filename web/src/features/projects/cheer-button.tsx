"use client";

import { useState } from "react";
import { nf, plural } from "@/lib/format";
import "./cheer-button.css";

/** 9 by 8 cells, always shown at 2px a cell: any other size blurs its edges */
const HEART =
  "M1 0h2v1h-2zM6 0h2v1h-2zM0 1h4v1h-4zM5 1h4v1h-4zM0 2h9v2h-9zM1 4h7v1h-7zM2 5h5v1h-5zM3 6h3v1h-3zM4 7h1v1h-1z";
/** the same heart pressed flat, for the moment before it jumps and as it lands */
const FLAT =
  "M0 1h3v1h-3zM6 1h3v1h-3zM-1 2h11v2h-11zM0 4h9v1h-9zM1 5h7v1h-7zM3 6h3v1h-3zM4 7h1v1h-1z";
const SMALL = "M1 0h1v1h-1zM3 0h1v1h-1zM0 1h5v2h-5zM1 3h3v1h-3zM2 4h1v1h-1z";

/**
 * Cheer a project. Grey until you do, then pink. A cheer makes it crouch, jump and land, with small hearts rising from it, and
 * the number goes up. Taking it back is quiet. CSS only, and still under reduced motion.
 */
export function CheerButton({
  project,
  count,
  on,
  onPress,
}: {
  project: string;
  /** everyone's cheers, yours included */
  count: number;
  on: boolean;
  /** says whether it was taken: a cheer that wasn't doesn't play */
  onPress: (on: boolean) => boolean;
}) {
  /** cheers given here: each one plays afresh, and one from before never does */
  const [plays, setPlays] = useState(0);
  const joy = on && plays > 0;
  return (
    <button
      type="button"
      className="px-cheer"
      aria-pressed={on}
      aria-label={`Cheer ${project}, ${plural(count, "cheer")}`}
      onClick={() => {
        if (onPress(!on) && !on) setPlays((n) => n + 1);
      }}
    >
      <span className="h" key={plays} data-joy={joy || undefined}>
        <Heart />
        {joy &&
          [0, 1, 2, 3].map((i) => (
            <svg
              key={i}
              className="up"
              viewBox="0 0 5 5"
              width={10}
              height={10}
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <path fill="currentColor" d={SMALL} />
            </svg>
          ))}
      </span>
      {count > 0 && <b>{nf.format(count)}</b>}
    </button>
  );
}

/** For whoever built it: how many, and nothing to press. */
export function CheerCount({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="px-cheer still">
      <span className="h">
        <Heart />
      </span>
      <b>{nf.format(count)}</b>
      <span className="px-sr">{count === 1 ? "cheer" : "cheers"}</span>
    </span>
  );
}

export const Heart = () => (
  <svg
    viewBox="0 0 9 8"
    width={18}
    height={16}
    shapeRendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <path className="full" fill="currentColor" d={HEART} />
    <path className="flat" fill="currentColor" d={FLAT} />
  </svg>
);

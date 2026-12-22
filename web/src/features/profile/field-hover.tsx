"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/site/avatar";
import { searchQuery } from "@/lib/query";
import { usePage } from "@/lib/store";
import type { BoardId } from "@/lib/types";
import { COLS, type Field, nearest, OPEN, type Per } from "./field";

type Hot = {
  i: number;
  x: number;
  y: number;
  size: number;
  /** near an end, the label lines up with that end instead of centring on the square */
  side?: "left" | "right";
};

const HALF = 120; // about half the longest label

/**
 * Says who a square is while a mouse points at it, and opens their profile. One listener for the whole drawing, and the
 * names (the search list) load on the first visit of the pointer. The board has the same people for keys and touch.
 */
export function FieldHover({
  cols,
  levels,
  board,
  children,
}: {
  /** the columns as they stand, three squares to a line and two */
  cols: Record<Per, number[][]>;
  levels: Field["levels"];
  board: BoardId;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hot, setHot] = useState<Hot | null>(null);
  const [asked, setAsked] = useState(false);
  // squares are matched to names by position, so a list from a newer build than this page would name the wrong people
  const outdated = usePage((s) => s.outdated);
  const { data } = useQuery({ ...searchQuery, enabled: asked && !outdated });
  const index = outdated ? undefined : data;
  // the same people in the same order as the squares: ranked on this board, ties in the snapshot's order
  const ranked = useMemo(() => {
    const key = board === "github" ? "gh" : "lc";
    return index
      ?.filter((e) => e[key] != null)
      .sort((a, b) => a[key]! - b[key]!)
      .map((e) => ({ ...e, rank: e[key]! }));
  }, [index, board]);
  const who = hot && ranked?.[hot.i];

  const move = (e: React.PointerEvent) => {
    const box = ref.current;
    const first = box?.querySelector<HTMLElement>("i");
    if (e.pointerType !== "mouse" || !box || !first) return;
    const r = box.getBoundingClientRect();
    const size = first.offsetWidth;
    const step = size + 1;
    const width = r.width / COLS;
    const per = Number(getComputedStyle(box).getPropertyValue("--per")) as Per;
    const at = e.clientX - r.left;
    const level = levels.findLast((l) => l.from * width <= at);
    if (!level) return setHot(null);
    const here = cols[per].slice(level.from, level.to);
    const start = level.from * width;
    const hit = nearest(
      here,
      (at - start) / step,
      (r.bottom - e.clientY) / step,
      per,
    );
    const i = hit ? here[hit.col]![hit.k]! : OPEN;
    if (!hit || i === OPEN) return setHot(null);
    if (i === hot?.i) return;
    const x = start + (hit.col * per + (hit.k % per)) * step;
    setHot({
      i,
      x,
      y: r.height - Math.floor(hit.k / per) * step - size,
      size,
      side: x < HALF ? "left" : x > r.width - HALF ? "right" : undefined,
    });
  };

  return (
    <div
      ref={ref}
      className="hov"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setAsked(true);
      }}
      onPointerMove={move}
      onPointerLeave={() => setHot(null)}
    >
      {children}
      {hot && who && (
        <Link
          href={`/u/${who.id}`}
          prefetch={false}
          tabIndex={-1}
          aria-hidden
          className="lk"
        >
          <span
            className="on"
            style={{ left: hot.x, top: hot.y, width: hot.size }}
          />
          <span
            className="tip"
            data-side={hot.side}
            style={{ left: hot.x + hot.size / 2, top: hot.y }}
          >
            <Avatar id={who.id} name={who.name} has={who.avatar} size={20} />
            <b>{who.name}</b>
            <em>#{who.rank}</em>
          </span>
        </Link>
      )}
    </div>
  );
}

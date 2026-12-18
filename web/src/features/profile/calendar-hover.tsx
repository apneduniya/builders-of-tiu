"use client";

import { useRef, useState } from "react";

type Geometry = {
  width: number;
  left: number;
  top: number;
  step: number;
  cell: number;
};

/** Reads the day under the pointer from the SVG's geometry; no per-cell elements or listeners. */
export function CalendarHover({
  start,
  days,
  offset,
  geometry: g,
}: {
  start: string;
  days: number[];
  offset: number;
  geometry: Geometry;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(
    null,
  );
  const t0 = Date.parse(`${start}T00:00:00Z`);
  return (
    <div
      ref={ref}
      aria-hidden
      className="absolute inset-x-0 top-0"
      style={{
        aspectRatio: `${g.width} / ${g.top + 7 * g.step - (g.step - g.cell)}`,
      }}
      onPointerLeave={() => setTip(null)}
      onPointerMove={(e) => {
        const box = ref.current?.getBoundingClientRect();
        if (!box) return;
        const scale = box.width / g.width;
        const col = Math.floor(
          ((e.clientX - box.left) / scale - g.left) / g.step,
        );
        const row = Math.floor(
          ((e.clientY - box.top) / scale - g.top) / g.step,
        );
        const i = col * 7 + row - offset;
        if (col < 0 || row < 0 || row > 6 || i < 0 || i >= days.length)
          return setTip(null);
        const date = new Date(t0 + i * 86_400_000).toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        });
        const n = days[i] ?? 0;
        setTip({
          x: (g.left + col * g.step + g.cell / 2) * scale,
          y: (g.top + row * g.step) * scale,
          text: `${n} contribution${n === 1 ? "" : "s"} · ${date}`,
        });
      }}
    >
      {tip && (
        <span
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md bg-foreground px-2 py-1 font-mono text-[11px] whitespace-nowrap text-background shadow-sm"
          style={{ left: tip.x, top: tip.y - 6 }}
        >
          {tip.text}
        </span>
      )}
    </div>
  );
}

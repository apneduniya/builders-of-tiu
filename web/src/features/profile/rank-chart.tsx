"use client";

import dynamic from "next/dynamic";

// Detent's chart (and motion) load only on profiles that have enough history to draw.
const BaselineChart = dynamic(
  () =>
    import("@/components/detent/components/baseline/BaselineChart").then(
      (m) => m.BaselineChart,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[22rem] animate-pulse rounded-xl bg-muted" />
    ),
  },
);

// The chart reads "up" when the value rises, so ranks are drawn negated: climbing to #1 reads as up.
export function RankChart({ points }: { points: [string, number][] }) {
  const data = points.map(([d, r]) => ({
    label: new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
    value: -r,
  }));
  return (
    <BaselineChart
      data={data}
      label="Rank"
      look="plain"
      format={(n) => `#${Math.abs(Math.round(n))}`}
    />
  );
}

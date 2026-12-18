import { nf } from "@/lib/format";
import { type Point, scaleLinear, smoothPath } from "@/lib/pixel/chart";

export type Tile = {
  label: string;
  value: number;
  caption: string;
  trend?: number[];
  /** what one point of the trend is, e.g. "Weekly, last 12 weeks" */
  trendLabel?: string;
  color?: string;
};

// After Pixel UI's stat tile (pixelui.dev), rendered on the server: same anatomy, no draw-in animation and no JS.
function Trend({
  data,
  color,
  id,
}: {
  data: number[];
  color: string;
  id: string;
}) {
  const x = scaleLinear([0, data.length - 1], [2, 118]);
  const y = scaleLinear([Math.min(...data), Math.max(...data)], [38, 4]);
  const line = smoothPath(data.map((v, i): Point => [x(i), y(v)]));
  return (
    <svg
      viewBox="0 0 120 40"
      aria-hidden="true"
      className="h-10 w-28 shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.18} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line}L118,40L2,40Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function StatTiles({ tiles }: { tiles: Tile[] }) {
  return (
    <>
      {/* phones: one compact row of numbers instead of three tall cards */}
      <dl className="grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card sm:hidden">
        {tiles.map((t) => (
          <div
            key={t.label}
            className="flex flex-col justify-between gap-1 px-3 py-3"
          >
            <dt className="text-[11px] leading-tight text-muted-foreground">
              {t.label}
            </dt>
            <dd className="font-mono text-xl tabular-nums">
              {nf.format(t.value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="hidden gap-3 sm:grid sm:grid-cols-3">
        {tiles.map((t, i) => (
          <div
            key={t.label}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5"
          >
            <p className="text-sm font-semibold text-muted-foreground">
              {t.label}
            </p>
            <div className="flex min-h-10 items-end justify-between gap-4">
              <p className="font-mono text-3xl font-medium tracking-tight tabular-nums">
                {nf.format(t.value)}
              </p>
              {t.trend && t.trend.length > 1 && (
                <figure className="relative">
                  <Trend
                    data={t.trend}
                    color={t.color ?? "var(--foreground)"}
                    id={`trend-${i}`}
                  />
                  {t.trendLabel && (
                    <figcaption className="absolute top-full right-0 mt-0.5 text-[10px] whitespace-nowrap text-muted-foreground">
                      {t.trendLabel}
                    </figcaption>
                  )}
                </figure>
              )}
            </div>
            <p className="text-xs font-semibold text-muted-foreground">
              {t.caption}
            </p>
          </div>
        ))}
      </div>
    </>
  );
}

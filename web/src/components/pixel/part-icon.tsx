import { cn } from "@/lib/utils";
import { PARTS, type PartKey } from "./parts-data";

/** A score part's colour icon (folder for projects, merge for outside PRs…), on the 12-cell glyph grid. */
export function PartIcon({
  part,
  size = 18,
  className,
}: {
  part: string;
  size?: 12 | 18 | 24 | 36;
  className?: string;
}) {
  const layers = PARTS[(part in PARTS ? part : "impact") as PartKey];
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("px-spr", className)}
      aria-hidden="true"
      focusable="false"
    >
      {layers.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  );
}

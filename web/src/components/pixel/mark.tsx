import { cn } from "@/lib/utils";
import { MARK_ANIM } from "./anim-marks";
import { BRAND } from "./brand-data";
import { animStyle, Frames } from "./frames";

/**
 * A colour mark (GitHub, LeetCode, LinkedIn, website globe, the logo) that plays its hover motion
 * when the link around it is hovered. Use it on links people choose to point at (header logo,
 * board tabs, profile links), not on repeated rows: those keep the still <PixelSprite />.
 */
export function PixelMark({
  name,
  size,
  className,
  label,
}: {
  name: keyof typeof MARK_ANIM;
  size: 12 | 18 | 24 | 36;
  className?: string;
  label?: string;
}) {
  const anim = MARK_ANIM[name];
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("px-spr px-anim", className)}
      style={animStyle(anim)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <Frames
        anim={anim}
        base={BRAND[name].map(([fill, d]) => (
          <path key={fill} fill={fill} d={d} />
        ))}
      />
    </svg>
  );
}

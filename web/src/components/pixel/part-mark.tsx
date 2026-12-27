import { cn } from "@/lib/utils";
import { PART_ANIM } from "./anim-parts";
import { animStyle, Frames } from "./frames";
import { PARTS } from "./parts-data";

/**
 * A colour object that plays its short motion when the switch or phrase around it is pointed at: the wrench turns, the heart
 * beats, the coin flips. Like <PixelMark />, for things rather than brands. A still one is <PartIcon />.
 */
export function PartMark({
  part,
  size,
  className,
}: {
  part: keyof typeof PART_ANIM;
  size: 12 | 18 | 24 | 36;
  className?: string;
}) {
  const anim = PART_ANIM[part];
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("px-spr px-anim", className)}
      style={animStyle(anim)}
      aria-hidden="true"
      focusable="false"
    >
      <Frames
        anim={anim}
        base={PARTS[part].map(([fill, d]) => (
          <path key={fill} fill={fill} d={d} />
        ))}
      />
    </svg>
  );
}

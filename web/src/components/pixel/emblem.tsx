import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EMBLEM_TIMING, loops } from "./anim-loop";
import { LoopIcon } from "./loop-icon";
import "./anim.css";

/**
 * A level's colour emblem, from the sprite in <IconSprite />. Drawn on a 16-cell grid, so it only
 * renders at 16 (the simpler drawing) or 32+ (the full drawing), where every cell is whole pixels.
 *
 * At 16px, flame, crown and egg loop wherever they are (their motion is what the thing always
 * does: fire burns, gold catches light, an egg about to hatch twitches). The other levels' motions
 * are actions, played once when the label or link around them is hovered, if `animate` is set.
 * Frames come from <EmblemFrameSprite /> by reference, so a 50-row board stays light.
 */
export function LevelEmblem({
  level,
  size = 16,
  label,
  animate,
  still,
  className,
}: {
  level: Level;
  size?: 16 | 32 | 48 | 64;
  /** Label only when the emblem stands alone; next to the level name it is decoration. */
  label?: boolean;
  /** For levels that don't loop: play the motion once when the label or link around it is hovered. */
  animate?: boolean;
  /** Never moves, not even flame, crown and egg: for lists of hundreds (search). */
  still?: boolean;
  /** No longer needed: flame, crown and egg loop everywhere. Accepted so older callers still compile. */
  loop?: boolean;
  className?: string;
}) {
  const v = size >= 32 ? "lg" : "sm";
  if (!still && v === "sm" && loops(level))
    return (
      <LoopIcon
        name={level}
        first={<use href={`#e-${level}-sm`} width="16" height="16" />}
        rest={<use className="px-ff" href={`#e-${level}-loop`} />}
        label={label ? LEVEL_NAME[level] : undefined}
        className={cn("px-em", className)}
      />
    );
  const t =
    v === "sm" && animate && !loops(level) ? EMBLEM_TIMING[level] : null;
  return (
    <svg
      viewBox={t ? "0 0 16 16" : undefined}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("px-em", t && "px-anim", className)}
      style={
        t
          ? ({ "--ms": `${t.ms}ms`, "--n": t.n } as React.CSSProperties)
          : undefined
      }
      role={label ? "img" : undefined}
      aria-label={label ? LEVEL_NAME[level] : undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {t ? (
        <>
          <g className="px-fb">
            <use href={`#e-${level}-sm`} />
          </g>
          {Array.from({ length: t.n }, (_, i) => (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: frames are fixed and ordered
              key={i}
              className="px-ff"
              style={{ "--i": i } as React.CSSProperties}
            >
              <use href={`#e-${level}-sm-f${i}`} />
            </g>
          ))}
        </>
      ) : (
        <use href={`#e-${level}-${v}`} />
      )}
    </svg>
  );
}

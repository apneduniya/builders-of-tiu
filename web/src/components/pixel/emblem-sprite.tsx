import { EMBLEM_ANIM } from "./anim-emblems";
import { loops } from "./anim-loop";
import { Strip } from "./loop-icon";
import { TICK_GLINT } from "./tick-data";

/**
 * The 16px level emblems' animation frames, defined once (like <IconSprite />) and referenced with
 * <use> by <LevelEmblem />. Flame, crown and egg loop on every board row, so the frames must not be
 * copied into each row. Rendered in the root layout next to <IconSprite />.
 */
export function EmblemFrameSprite() {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="absolute"
      focusable="false"
    >
      <defs>
        {Object.entries(EMBLEM_ANIM).flatMap(([level, anim]) =>
          // a looping one is a strip of its frames, the others take turns
          loops(level) ? (
            <g key={level} id={`e-${level}-loop`}>
              <Strip frames={anim.frames} />
            </g>
          ) : (
            anim.frames.map(([dx, dy, layers], i) => (
              <symbol
                // biome-ignore lint/suspicious/noArrayIndexKey: frames are fixed and ordered
                key={`${level}-${i}`}
                id={`e-${level}-sm-f${i}`}
                viewBox="0 0 16 16"
                overflow="visible"
              >
                <g transform={dx || dy ? `translate(${dx} ${dy})` : undefined}>
                  {layers.map(([fill, d]) => (
                    <path key={fill} fill={fill} d={d} />
                  ))}
                </g>
              </symbol>
            ))
          ),
        )}
        {/* the light crossing the claimed tick (features/claim/claimed-tick.tsx) */}
        <g id="i-claimed-loop">
          <Strip frames={TICK_GLINT.map((layers) => [0, 0, layers])} />
        </g>
      </defs>
    </svg>
  );
}

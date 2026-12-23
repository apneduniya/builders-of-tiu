import { BRAND } from "@/components/pixel/brand-data";
import { EMBLEMS } from "@/components/pixel/emblems-data";
import { ICONS } from "@/components/pixel/icons-data";
import { TICK } from "@/components/pixel/tick-data";

// Icons repeated on every row are defined once here and referenced with <use>, so a 50-row board doesn't
// carry 150 copies of the same paths. Colour marks, plus one grey row glyph (web); the level emblems live here too (see LevelEmblem).
const ROW_BRANDS = ["github", "leetcode", "linkedin", "globe"] as const;
export type RowIcon = (typeof ROW_BRANDS)[number];
/** One-colour glyphs for rows, where marks sit quiet and grey (board rows: "web" is a person's website). */
export type RowGlyph = "web";

export function IconSprite() {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="absolute"
      focusable="false"
    >
      <defs>
        {ROW_BRANDS.map((n) => (
          <symbol key={n} id={`i-${n}`} viewBox="0 0 12 12">
            {BRAND[n].map(([fill, d]) => (
              <path key={fill} fill={fill} d={d} />
            ))}
          </symbol>
        ))}
        <symbol id="i-web" viewBox="0 0 24 24">
          <path fill="currentColor" d={ICONS.globe} />
        </symbol>
        <symbol id="i-claimed" viewBox="0 0 16 16">
          {TICK.map(([fill, d]) => (
            <path key={fill} fill={fill} d={d} />
          ))}
        </symbol>
        {Object.entries(EMBLEMS).flatMap(([level, drawings]) =>
          (["sm", "lg"] as const).map((v) => (
            <symbol
              key={`${level}-${v}`}
              id={`e-${level}-${v}`}
              viewBox="0 0 16 16"
            >
              {drawings[v].map(([fill, d]) => (
                <path key={fill} fill={fill} d={d} />
              ))}
            </symbol>
          )),
        )}
      </defs>
    </svg>
  );
}

export function SpriteIcon({
  name,
  size = 12,
  className,
}: {
  name: RowIcon | RowGlyph;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
      shapeRendering="crispEdges"
      className={className}
    >
      <use href={`#i-${name}`} />
    </svg>
  );
}

import { BRAND } from "@/components/pixel/brand-data";
import { EMBLEMS } from "@/components/pixel/emblems-data";
import { ICONS } from "@/components/pixel/icons-data";

// Icons repeated on every row are defined once here and referenced with <use>, so a 50-row board doesn't
// carry 150 copies of the same paths. The colour level emblems live here too (see LevelEmblem).
const ROW_ICONS = ["linkedin", "globe"] as const;
const ROW_BRANDS = ["github", "leetcode"] as const;
export type RowIcon = (typeof ROW_ICONS)[number] | (typeof ROW_BRANDS)[number];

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
        {ROW_ICONS.map((n) => (
          <symbol key={n} id={`i-${n}`} viewBox="0 0 24 24">
            <path d={ICONS[n]} />
          </symbol>
        ))}
        {ROW_BRANDS.map((n) => (
          <symbol key={n} id={`i-${n}`} viewBox="0 0 12 12">
            {BRAND[n].map(([fill, d]) => (
              <path key={fill} fill={fill} d={d} />
            ))}
          </symbol>
        ))}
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
  name: RowIcon;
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

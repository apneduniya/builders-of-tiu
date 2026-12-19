import { ICONS } from "@/components/pixel/icons-data";

// Icons repeated on every row are defined once here and referenced with <use>, so a 50-row board doesn't
// carry 150 copies of the same paths.
const ROW_ICONS = [
  "github",
  "leetcode",
  "linkedin",
  "globe",
  "crown",
  "flame",
  "brick",
  "sprout",
  "egg",
] as const;
export type RowIcon = (typeof ROW_ICONS)[number];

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

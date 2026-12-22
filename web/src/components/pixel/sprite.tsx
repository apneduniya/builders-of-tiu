// Pixel icons: one colour, 12-cell grid. Render at 12, 18, 24 or 36px so each cell lands on whole device pixels.
import { cn } from "@/lib/utils";
import { BRAND, type BrandName } from "./brand-data";
import { ICONS, type IconName } from "./icons-data";

/** Older sprite names kept as aliases, so callers read the same. */
const ALIAS = {
  bot: "logo",
  rocket: "zap",
} as const;
export type SpriteName = IconName | BrandName | keyof typeof ALIAS;

export function PixelSprite({
  name,
  size,
  className,
  label,
  animate,
}: {
  name: SpriteName;
  size?: number;
  className?: string;
  /** Give a label only when the icon carries meaning on its own. */
  label?: string;
  /** One-colour glyphs only: hop when the link or button around it is hovered. Colour marks
   *  that animate are <PixelMark />. */
  animate?: boolean;
}) {
  const key = (ALIAS as Record<string, string>)[name] ?? name;
  const brand = key in BRAND ? BRAND[key as BrandName] : null;
  return (
    <svg
      viewBox={brand ? "0 0 12 12" : "0 0 24 24"}
      width={size}
      height={size}
      fill="currentColor"
      shapeRendering="crispEdges"
      className={cn("px-spr", animate && !brand && "px-hop", className)}
      style={
        animate && !brand
          ? ({ "--c": `${(size ?? 18) / 12}px` } as React.CSSProperties)
          : undefined
      }
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {brand ? (
        brand.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)
      ) : (
        <path d={ICONS[key as IconName]} />
      )}
    </svg>
  );
}

// Pixel icons: one colour, 12-cell grid. Render at 12, 18, 24 or 36px so each cell lands on whole device pixels.
import { cn } from "@/lib/utils";
import { ICONS, type IconName } from "./icons-data";

/** Older sprite names kept as aliases, so callers read the same. */
const ALIAS = {
  bot: "logo",
  rocket: "zap",
} as const;
export type SpriteName = IconName | keyof typeof ALIAS;

export function PixelSprite({
  name,
  size,
  className,
  label,
}: {
  name: SpriteName;
  size?: number;
  className?: string;
  /** Give a label only when the icon carries meaning on its own. */
  label?: string;
}) {
  const key = (ALIAS as Record<string, IconName>)[name] ?? (name as IconName);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      shapeRendering="crispEdges"
      className={cn("px-spr", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={ICONS[key]} />
    </svg>
  );
}

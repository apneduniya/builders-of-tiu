import { asset } from "@/lib/base";
import { cn } from "@/lib/utils";

// Mirrored photo (ADR 0005), or a gradient seeded from the id so the same person always gets the same one.
function hue(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

export function Avatar({
  id,
  name,
  has,
  size = 40,
  className,
  priority,
  fluid,
}: {
  id: string;
  name: string;
  has: boolean;
  size?: number;
  className?: string;
  priority?: boolean;
  /** size comes from className (responsive); `size` still picks the image file */
  fluid?: boolean;
}) {
  const box = fluid ? undefined : { width: size, height: size };
  if (has) {
    return (
      // biome-ignore lint/performance/noImgElement: static export, images are pre-sized WebP
      <img
        src={asset(`/avatars/${id}-${size > 48 ? 256 : 96}.webp`)}
        srcSet={
          size <= 48 ? `${asset(`/avatars/${id}-96.webp`)} 2x` : undefined
        }
        alt=""
        width={size}
        height={size}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={cn(
          "shrink-0 rounded-full bg-muted object-cover ring-1 ring-black/5 dark:ring-white/10",
          className,
        )}
        style={box}
      />
    );
  }
  const h = hue(id);
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "block shrink-0 rounded-full ring-1 ring-black/5 dark:ring-white/10",
        className,
      )}
      style={{
        ...box,
        background: `radial-gradient(circle at 28% 26%, hsl(${(h + 40) % 360} 90% 78%), transparent 55%), radial-gradient(circle at 75% 80%, hsl(${(h + 200) % 360} 80% 62%), transparent 60%), hsl(${h} 70% 58%)`,
      }}
    />
  );
}

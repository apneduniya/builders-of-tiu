import { asset } from "@/lib/base";
import { cn } from "@/lib/utils";

// Mirrored photo (ADR 0005), or a pixel identicon seeded from the id so the same person always gets the same one.
function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/** The small file is sharp to 48px on a 2x screen; above that each screen takes the smallest that is sharp on it. */
const files = (id: string, size: number) =>
  size > 48
    ? [160, 256].map((w) => `${asset(`/avatars/${id}-${w}.webp`)} ${w}w`).join()
    : `${asset(`/avatars/${id}-96.webp`)} 2x`;

/** A rounded square, the same shape at every size: the boards' 10px on 36. */
export function Avatar({
  id,
  has,
  size = 40,
  className,
  priority,
  fluid,
  src,
}: {
  id: string;
  /** kept for callers; images are decorative because the name is always printed beside them */
  name: string;
  has: boolean;
  size?: number;
  className?: string;
  priority?: boolean;
  /** size comes from className (responsive); `size` still picks the image file */
  fluid?: boolean;
  /** a picture that isn't one of the site's files yet (someone who just joined) */
  src?: string | null;
}) {
  const box = fluid ? undefined : { width: size, height: size };
  if (has) {
    return (
      // biome-ignore lint/performance/noImgElement: static export, images are pre-sized WebP
      <img
        src={src ?? asset(`/avatars/${id}-${size > 48 ? 256 : 96}.webp`)}
        srcSet={src ? undefined : files(id, size)}
        sizes={size > 48 && !src ? `${size}px` : undefined}
        alt=""
        width={size}
        height={size}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={cn(
          "shrink-0 rounded-[28%] bg-muted object-cover",
          className,
        )}
        style={box}
      />
    );
  }
  // No photo: a 5x5 mirrored pixel identicon, the way GitHub draws accounts without a picture.
  let x = Math.imul(hash(id) + 1, 2654435761);
  const bits: boolean[] = [];
  for (let i = 0; i < 15; i++) {
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    bits.push(((x >>> 16) & 1) === 1);
  }
  const h = hash(id) % 360;
  const cells: string[] = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      const k = r * 3 + (c < 3 ? c : 4 - c);
      if (bits[k]) cells.push(`M${c + 1} ${r + 1}h1v1h-1z`);
    }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 7 7"
      shapeRendering="crispEdges"
      className={cn("block shrink-0 rounded-[28%]", className)}
      style={{ ...box, background: "#f0f0f3" }}
    >
      <path d={cells.join("")} fill={`hsl(${h} 48% 52%)`} />
    </svg>
  );
}

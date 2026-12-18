import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

// Share images (next/og, built once at export time). Satori reads TTF/OTF only, and PNG/JPEG only.
const font = (dir: string, file: string) =>
  readFile(join(process.cwd(), "node_modules/geist/dist/fonts", dir, file));

export async function ogFonts() {
  const [regular, semibold, mono] = await Promise.all([
    font("geist-sans", "Geist-Regular.ttf"),
    font("geist-sans", "Geist-SemiBold.ttf"),
    font("geist-mono", "GeistMono-Regular.ttf"),
  ]);
  return [
    {
      name: "Geist",
      data: regular,
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: "Geist",
      data: semibold,
      weight: 600 as const,
      style: "normal" as const,
    },
    {
      name: "Geist Mono",
      data: mono,
      weight: 400 as const,
      style: "normal" as const,
    },
  ];
}

/** The mirrored WebP avatar as a PNG data URL (Satori can't read WebP), or null for the gradient fallback. */
export async function avatarPng(id: string, has: boolean) {
  if (!has) return null;
  try {
    const png = await sharp(
      join(process.cwd(), "public/avatars", `${id}-256.webp`),
    )
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export function hueOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

export const INK = "#0a0a0a";
export const MUTED = "#5c5c5c";
export const LINE = "#ebebeb";
export const BRAND = "#2f5bea";
export const SHADES = [1, 0.75, 0.55, 0.4, 0.3, 0.22, 0.16].map(
  (a) => `rgba(10,10,10,${a})`,
);

/** The no-photo fallback for share images: Satori renders layered radial gradients muddily, so use one clean linear one. */
export const fallbackBg = (id: string) => {
  const h = hueOf(id);
  return `linear-gradient(135deg, hsl(${(h + 40) % 360} 85% 74%), hsl(${h} 70% 56%) 60%, hsl(${(h + 200) % 360} 70% 58%))`;
};

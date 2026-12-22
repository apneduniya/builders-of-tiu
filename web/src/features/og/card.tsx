import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

// Share images (next/og, built once at export time). Satori reads TTF/OTF only, and PNG/JPEG only.
// General Sans OTF is downloaded at build time (scripts/fonts.mjs); the licence doesn't allow committing it.
const font = (file: string) =>
  readFile(join(process.cwd(), "src/features/og/fonts", file));

// Bricolage Grotesque (SIL OFL, licence beside it) may be committed: static cuts at the display optical size.
const asset = (file: string) =>
  readFile(join(process.cwd(), "src/features/og/assets", file));

export async function ogFonts() {
  const [regular, medium, semibold, display, displayBold] = await Promise.all([
    font("GeneralSans-Regular.otf"),
    font("GeneralSans-Medium.otf"),
    font("GeneralSans-Semibold.otf"),
    asset("BricolageGrotesque-Medium.ttf"),
    asset("BricolageGrotesque-SemiBold.ttf"),
  ]);
  return [
    {
      name: "General Sans",
      data: regular,
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: "General Sans",
      data: medium,
      weight: 500 as const,
      style: "normal" as const,
    },
    {
      name: "General Sans",
      data: semibold,
      weight: 600 as const,
      style: "normal" as const,
    },
    {
      name: "Bricolage Grotesque",
      data: display,
      weight: 500 as const,
      style: "normal" as const,
    },
    {
      name: "Bricolage Grotesque",
      data: displayBold,
      weight: 600 as const,
      style: "normal" as const,
    },
  ];
}

/** The pixel hills scene (pre-rendered from components/pixel/scene.tsx) as a data URL for the card's background. */
export async function hillsPng() {
  const png = await readFile(
    join(process.cwd(), "src/features/og/assets/hills.png"),
  );
  return `data:image/png;base64,${png.toString("base64")}`;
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

export const INK = "#131316";
export const MUTED = "#55555f";
export const LINE = "#e9e9e6";
export const BRAND = "#131316";
export const SHADES = [1, 0.75, 0.55, 0.4, 0.3, 0.22, 0.16].map(
  (a) => `rgba(10,10,10,${a})`,
);

/** The no-photo fallback for share images: Satori renders layered radial gradients muddily, so use one clean linear one. */
export const fallbackBg = (id: string) => {
  const h = hueOf(id);
  return `linear-gradient(135deg, hsl(${(h + 40) % 360} 85% 74%), hsl(${h} 70% 56%) 60%, hsl(${(h + 200) % 360} 70% 58%))`;
};

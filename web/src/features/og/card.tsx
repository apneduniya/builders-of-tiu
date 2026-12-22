import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import sharp from "sharp";
import { BRAND as MARKS } from "@/components/pixel/brand-data";
import { EMBLEMS } from "@/components/pixel/emblems-data";
import type { Level } from "@/lib/types";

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

export const INK = "#111114";
/** Next to nothing lighter than ink reads on the sky, so quiet text is ink too, set smaller and at a lighter weight. */
export const PAD = 64;
/** one cell of the scene, in px; everything standing in it keeps to this grid */
const CELL = 4;
/** the ghat's tread the plinths stand on (scripts/og-scene.mjs) */
const FOOT = 576;

/** The hero's river as a data URL: `podium` has the three plinths, `stand` one larger plinth (scripts/og-scene.mjs). */
export async function riverPng(scene: "podium" | "stand") {
  const png = await readFile(
    join(process.cwd(), `src/features/og/assets/river-${scene}.png`),
  );
  return `data:image/png;base64,${png.toString("base64")}`;
}

const svgUrl = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
/** A pixel drawing's colour layers as an image. Outside a page there are no CSS variables, so their fallbacks count. */
const layersUrl = (
  layers: readonly (readonly [string, string])[],
  cells: number,
) =>
  svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cells} ${cells}" width="${cells * 8}" height="${cells * 8}" shape-rendering="crispEdges">${layers
      .map(([fill, d]) => {
        const c = fill.match(/^var\([^,]+,\s*(.+)\)$/)?.[1] ?? fill;
        return `<path fill="${c === "currentColor" ? INK : c}" d="${d}"/>`;
      })
      .join("")}</svg>`,
  );

function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/** The same 5 by 5 identicon as components/site/avatar.tsx, for people without a photo. */
function identicon(id: string) {
  let x = Math.imul(hash(id) + 1, 2654435761);
  const bits: boolean[] = [];
  for (let i = 0; i < 15; i++) {
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    bits.push(((x >>> 16) & 1) === 1);
  }
  let d = "";
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++)
      if (bits[r * 3 + (c < 3 ? c : 4 - c)]) d += `M${c + 1} ${r + 1}h1v1h-1z`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7 7" width="448" height="448" shape-rendering="crispEdges"><path fill="#f0f0f3" d="M0 0h7v7h-7z"/><path fill="hsl(${hash(id) % 360}, 48%, 52%)" d="${d}"/></svg>`,
  );
}

/** A photo in the podium's ink frame with cut corners, one scene cell thick. */
export async function framedPhoto(id: string, has: boolean, size: number) {
  const inner = size - 2 * CELL;
  const photo = has
    ? await readFile(
        join(process.cwd(), "public/avatars", `${id}-256.webp`),
      ).catch(() => identicon(id))
    : identicon(id);
  const frame = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" shape-rendering="crispEdges"><path fill="${INK}" d="M${CELL} 0H${size - CELL}V${CELL}H${size}V${size - CELL}H${size - CELL}V${size}H${CELL}V${size - CELL}H0V${CELL}H${CELL}z"/></svg>`,
  );
  const png = await sharp(frame)
    .composite([
      {
        input: await sharp(photo)
          .resize(inner, inner, { fit: "cover" })
          .png()
          .toBuffer(),
        left: CELL,
        top: CELL,
      },
    ])
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** The site's logo and name. */
export function Wordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      {/* biome-ignore lint/performance/noImgElement: Satori renders <img> */}
      <img src={layersUrl(MARKS.logo, 12)} width={48} height={48} alt="" />
      <div
        style={{
          display: "flex",
          fontFamily: "Bricolage Grotesque",
          fontSize: 32,
          fontWeight: 600,
          letterSpacing: -0.6,
        }}
      >
        Builders of TIU
      </div>
    </div>
  );
}

/** The full-bleed scene every share image is set on: words on the sky at the left, people on the ghat at the right. */
export function Scene({ bg, children }: { bg: string; children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundImage: `url(${bg})`,
        backgroundSize: "1200px 630px",
        fontFamily: "General Sans",
        fontWeight: 500,
        color: INK,
      }}
    >
      {children}
    </div>
  );
}

/** One person on the `stand` plinth, their level's emblem on a lime tablet in the brick, on the scene's own grid. */
export function OnPlinth({ photo, level }: { photo: string; level?: Level }) {
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
      {/* biome-ignore lint/performance/noImgElement: Satori renders <img> */}
      <img
        src={photo}
        width={184}
        height={184}
        alt=""
        style={{ position: "absolute", left: 944, top: FOOT - 112 - 184 }}
      />
      <div
        style={{
          position: "absolute",
          left: 996,
          top: 476,
          width: 80,
          height: 80,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f2ebdc",
          border: `${CELL}px solid #c2aa8c`,
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: Satori renders <img> */}
        <img
          src={
            level ? layersUrl(EMBLEMS[level].lg, 16) : layersUrl(MARKS.logo, 12)
          }
          width={level ? 64 : 48}
          height={level ? 64 : 48}
          alt=""
        />
      </div>
    </div>
  );
}

/** Top three on the `podium` plinths: where each stands and how tall the brick is under them. */
export const PODIUM = [
  { left: 788, top: FOOT - 80, photo: 104 },
  { left: 608, top: FOOT - 64, photo: 88 },
  { left: 968, top: FOOT - 52, photo: 88 },
] as const;

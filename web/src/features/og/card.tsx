import "server-only";
import { ImageResponse } from "next/og";
import type { ReactElement, ReactNode } from "react";
import { BRAND as MARKS } from "@/components/pixel/brand-data";
import { ASLEEP } from "@/components/pixel/cat-asleep";
import { EMBLEMS } from "@/components/pixel/emblems-data";
import { bq1, displayName } from "@/lib/format";
import { LEVEL_ORDER } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { ogFile, ogPhoto } from "./files";

// Share images (next/og), drawn when a link is first shared and kept until the data changes. Satori reads TTF/OTF only, and
// PNG/JPEG only. The fonts and scenes are in files.ts: General Sans's licence allows serving it, not handing it out.
const font = (file: string) => ogFile(`fonts/${file}`);
const asset = (file: string) => ogFile(`assets/${file}`);

async function loadFonts() {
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

// read once and kept: every image needs them
let fonts: ReturnType<typeof loadFonts> | undefined;
export const size = { width: 1200, height: 630 };
export async function image(
  el: ReactElement,
  dims: { width: number; height: number },
) {
  fonts ??= loadFonts().catch((e) => {
    fonts = undefined; // the next image reads them again
    throw e;
  });
  return new ImageResponse(el, { ...dims, fonts: await fonts });
}
export const shareImage = (el: ReactElement) => image(el, size);

export const INK = "#111114";
/** Next to nothing lighter than ink reads on the sky, so quiet text is ink too, set smaller and at a lighter weight. */
export const PAD = 64;
/** one cell of the scene, in px; everything standing in it keeps to this grid */
const CELL = 4;
/** the ghat's tread the plinths stand on (scripts/og-scene.mjs) */
const FOOT = 576;

type Backdrop = "podium" | "stand" | "ghat" | "stairs";
const rivers = new Map<Backdrop, Promise<string>>();
/**
 * The hero's river as a data URL (scripts/og-scene.mjs): `podium` has the top three's plinths, `stand` one larger plinth,
 * `ghat` none, `stairs` five rising ones.
 */
export function riverPng(scene: Backdrop) {
  let url = rivers.get(scene);
  if (!url) {
    url = asset(`river-${scene}.png`)
      .then(
        (png) => `data:image/png;base64,${Buffer.from(png).toString("base64")}`,
      )
      .catch((e) => {
        rivers.delete(scene);
        throw e;
      });
    rivers.set(scene, url);
  }
  return url;
}

export const svgUrl = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
/** A pixel drawing's colour layers as an image. Outside a page there are no CSS variables, so their fallbacks count. */
export const layersUrl = (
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
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7 7" width="448" height="448" shape-rendering="crispEdges"><path fill="#f0f0f3" d="M0 0h7v7h-7z"/><path fill="hsl(${hash(id) % 360}, 48%, 52%)" d="${d}"/></svg>`,
  );
}

/** A photo ready for `Framed`: theirs, or the identicon. */
export async function photoUrl(id: string, has: boolean) {
  const jpeg = has ? await ogPhoto(id) : null;
  return jpeg
    ? `data:image/jpeg;base64,${Buffer.from(jpeg).toString("base64")}`
    : identicon(id);
}

const frame = (size: number) =>
  svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="${INK}" d="M${CELL} 0H${size - CELL}V${CELL}H${size}V${size - CELL}H${size - CELL}V${size}H${CELL}V${size - CELL}H0V${CELL}H${CELL}z"/></svg>`,
  );

/** A photo in the podium's ink frame with cut corners, one scene cell thick. */
export function Framed({
  photo,
  size,
  left,
  top,
}: {
  photo: string;
  size: number;
  left?: number;
  top?: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        width: size,
        height: size,
        ...(left === undefined
          ? { position: "relative" }
          : { position: "absolute", left, top }),
      }}
    >
      <Img src={frame(size)} w={size} left={0} top={0} />
      <Img src={photo} w={size - 2 * CELL} left={CELL} top={CELL} />
    </div>
  );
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

/** The words of a page's image: the wordmark, its title as large as it fits, and one or two short lines. */
export function Words({
  title,
  titleSize = 104,
  name,
  lines,
}: {
  title: string;
  titleSize?: number;
  /** who the page is about, when the title is a question */
  name?: string;
  lines: string[];
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        position: "absolute",
        left: PAD,
        top: 48,
      }}
    >
      <Wordmark />
      <div
        style={{
          display: "flex",
          marginTop: 36,
          fontFamily: "Bricolage Grotesque",
          fontSize: titleSize,
          fontWeight: 600,
          letterSpacing: titleSize * -0.034,
          lineHeight: 1,
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: 20,
          fontSize: 32,
          lineHeight: 1.35,
          letterSpacing: -0.3,
        }}
      >
        {name && <span style={{ fontWeight: 600 }}>{name}</span>}
        {lines.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </div>
  );
}

export const Img = (p: {
  src: string;
  w: number;
  h?: number;
  left?: number;
  top?: number;
}) => (
  // biome-ignore lint/performance/noImgElement: Satori renders <img>
  <img
    src={p.src}
    width={p.w}
    height={p.h ?? p.w}
    alt=""
    style={
      p.left === undefined
        ? undefined
        : { position: "absolute", left: p.left, top: p.top }
    }
  />
);

/** An emblem on a lime tablet set in a plinth's brick, on the scene's own grid; it covers the plinth's place. */
function Tablet({
  left,
  top,
  level,
}: {
  left: number;
  top: number;
  level?: Level;
}) {
  const px = level ? 64 : 48;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: 80,
        height: 80,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f2ebdc",
        border: `${CELL}px solid #c2aa8c`,
      }}
    >
      <Img
        src={
          level ? layersUrl(EMBLEMS[level].lg, 16) : layersUrl(MARKS.logo, 12)
        }
        w={px}
      />
    </div>
  );
}

/** the `stand` plinth's top edge */
const STAND = FOOT - 112;
/** One person on the `stand` plinth, their level's emblem in the brick. */
export function OnPlinth({ photo, level }: { photo: string; level?: Level }) {
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
      <Framed photo={photo} size={184} left={944} top={STAND - 184} />
      <Tablet left={996} top={STAND + 12} level={level} />
    </div>
  );
}

const CAT: Record<string, string> = {
  w: "#ffffff",
  s: "#dde3f0",
  g: "#b9c2d8",
  e: "#97a3c0",
  i: "#ffc2c4",
  p: "#ee7f95",
  k: "#262b3d",
};
/** The site's cat asleep on the `stand` plinth, for pages about a place nobody has taken yet. */
export function CatOnPlinth() {
  const w = ASLEEP[0].length;
  const h = ASLEEP.length;
  const cells = ASLEEP.flatMap((row, y) =>
    [...row].flatMap((c, x) =>
      CAT[c] ? [`<path fill="${CAT[c]}" d="M${x} ${y}h1v1h-1z"/>`] : [],
    ),
  ).join("");
  const src = svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 8}" height="${h * 8}" shape-rendering="crispEdges">${cells}</svg>`,
  );
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
      <Img
        src={src}
        w={w * CELL}
        h={h * CELL}
        left={976}
        top={STAND - h * CELL}
      />
      <Tablet left={996} top={STAND + 12} />
    </div>
  );
}

/** The five levels' emblems on the `stairs`, the first step nearest. */
export function LevelStairs() {
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
      {LEVEL_ORDER.toReversed().map((level, i) => (
        <Tablet
          key={level}
          left={632 + i * 104}
          top={FOOT - (104 + i * 24) + 12}
          level={level}
        />
      ))}
    </div>
  );
}

type Standing = { id: string; name: string; avatar: boolean; bq?: number };
/** where each person's plate ends, and how large their photo is: first, second and third on the `podium` */
const PODIUM = [
  { left: 788, foot: FOOT - 88, photo: 104 },
  { left: 608, foot: FOOT - 72, photo: 88 },
  { left: 968, foot: FOOT - 60, photo: 88 },
];
/** side by side on the `ghat`, nobody higher than anyone */
const GHAT = [608, 788, 968].map((left) => ({
  left,
  foot: FOOT + 32,
  photo: 136,
}));

/** a name that doesn't fit its plate goes by its first word, rather than being cut short */
const plateName = (name: string, fits: number) =>
  name.length > fits ? displayName(name).split(" ")[0] : displayName(name);

/** Up to three people with their names, on the top three's plinths or level on the ghat. */
export async function People({
  who,
  on,
}: {
  who: Standing[];
  on: "podium" | "ghat";
}) {
  const at = on === "podium" ? PODIUM : GHAT;
  const three = who.slice(0, 3);
  const photos = await Promise.all(three.map((p) => photoUrl(p.id, p.avatar)));
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
      {three.map((p, i) => (
        <div
          key={p.id}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            position: "absolute",
            left: at[i].left,
            top: at[i].foot - 200,
            width: 168,
            height: 200,
          }}
        >
          <Framed photo={photos[i]} size={at[i].photo} />
          <div
            style={{
              display: "flex",
              marginTop: 8,
              border: `2px solid ${INK}`,
              background: "#ffffff",
              fontSize: 17,
              lineHeight: 1.2,
              fontWeight: 600,
              letterSpacing: -0.3,
            }}
          >
            <div
              style={{
                display: "block",
                maxWidth: p.bq === undefined ? 164 : 124,
                padding: "4px 7px",
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
              }}
            >
              {plateName(p.name, p.bq === undefined ? 16 : 12)}
            </div>
            {p.bq !== undefined && (
              <div
                style={{
                  display: "flex",
                  padding: "4px 7px",
                  background: INK,
                  color: "#ffffff",
                }}
              >
                {bq1(p.bq)}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

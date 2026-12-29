import { PartIcon } from "@/components/pixel/part-icon";
import { asset } from "@/lib/base";

// The cover of a project that has no picture of its own: what it is built with, on hills printed in that
// language's colour with an ordered dither (the hero's technique). The hills come from the name, so two projects in
// one language differ and each keeps its own. Cells are 8 CSS px and never scaled, whatever the cover's width.
const CELL = 8;
const W = 76; // 608px: covers are cropped from the middle, the widest is a one-column tablet card
const H = 46;

/** GitHub's language colours, by logo. */
const TINT: Record<string, string> = {
  astro: "#ff5a03",
  bash: "#89e051",
  c: "#6b7280",
  cplusplus: "#f34b7d",
  csharp: "#7355dd",
  css3: "#663399",
  dart: "#00b4ab",
  go: "#00add8",
  html5: "#e34c26",
  java: "#b07219",
  javascript: "#e8c93a",
  jupyter: "#da5b0b",
  kotlin: "#a97bff",
  lua: "#3b4bb8",
  nodejs: "#5fa04e",
  php: "#4f5d95",
  python: "#3572a5",
  r: "#198ce7",
  ruby: "#a5262a",
  rust: "#dea584",
  sass: "#c6538c",
  solidity: "#7a7f8f",
  svelte: "#ff3e00",
  swift: "#f05138",
  typescript: "#3178c6",
  vuejs: "#41b883",
};
TINT.flutter = TINT.dart; // it stands in for the language (pipeline/src/stack.ts)
const FOLDER = "#d99a2b";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function hills(name: string) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++)
    h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };
  const wave = () => {
    const [a, b, p, q] = [next(), next(), next() * 6.28, next() * 6.28];
    return (x: number) =>
      Math.sin(x * (0.09 + a * 0.07) + p) * 3.2 +
      Math.sin(x * (0.2 + b * 0.12) + q) * 1.4;
  };
  // how far below each ridge a cell sits decides how densely it prints
  const layer = (ridge: (x: number) => number, base: number, depth: number) => {
    let d = "";
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; ) {
        const on = (i: number) =>
          i < W &&
          (y - base - ridge(i)) / depth >
            (BAYER[(y % 4) * 4 + (i % 4)] + 0.5) / 16;
        let e = x;
        while (on(e)) e++;
        if (e > x) d += `M${x} ${y}h${e - x}v1H${x}z`;
        x = Math.max(e, x + 1);
      }
    return d;
  };
  return [layer(wave(), H - 17, 15), layer(wave(), H - 8, 9)];
}

export function ProjectCover({
  name,
  stack,
}: {
  name: string;
  stack: string[];
}) {
  // the language comes last, unless what is built on it says it already
  const lang = stack.findLast((k) => TINT[k]) ?? stack.at(-1);
  const [far, near] = hills(name);
  return (
    <div
      className="shot cover"
      aria-hidden="true"
      style={
        {
          "--tint": lang ? (TINT[lang] ?? "#8b8d98") : FOLDER,
        } as React.CSSProperties
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * CELL}
        height={H * CELL}
        shapeRendering="crispEdges"
        focusable="false"
      >
        <path className="far" d={far} />
        <path className="near" d={near} />
      </svg>
      <span className="tile">
        {stack[0] ? (
          // biome-ignore lint/performance/noImgElement: a small static SVG
          <img src={asset(`/stack/${stack[0]}.svg`)} alt="" />
        ) : (
          <PartIcon part="projects" size={36} />
        )}
      </span>
    </div>
  );
}

import "./empty-podium.css";
import { drawPlinths } from "./podium-art";
import { PALETTES } from "./sky-palette";

// The 404's picture: the hero's podium with nobody on it. The three places read 4, 0, 4, and a pigeon has first.
// Drawn once at build time as SVG paths, one per colour, on the scene's cell grid.
const W = 78;
const FOOT = 40; // the tread the plinths stand on
const PLINTHS = [
  { x: 1, y: 22, w: 24, h: 18, place: 2, digit: 4, scale: 2 },
  { x: 27, y: 17, w: 24, h: 23, place: 1, digit: 0, scale: 2 },
  { x: 53, y: 24, w: 24, h: 16, place: 3, digit: 4, scale: 2 },
];

type Cells = Map<string, string>;
/** cells to one path per colour, runs of a row joined */
function Paths({ cells }: { cells: Cells }) {
  const by = new Map<string, string>();
  for (const [at, c] of cells) {
    const [x, y] = at.split(",").map(Number);
    if (cells.get(`${x - 1},${y}`) === c) continue;
    let n = 1;
    while (cells.get(`${x + n},${y}`) === c) n++;
    by.set(c, `${by.get(c) ?? ""}M${x} ${y}h${n}v1h-${n}z`);
  }
  return [...by].map(([c, d]) => <path key={c} fill={c} d={d} />);
}

function podium(): Cells {
  const cells: Cells = new Map();
  const rgb = (h: string) =>
    [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  drawPlinths(
    {
      set: (x, y, c) => void cells.set(`${x},${y}`, c),
      get: (x, y) => {
        const c = cells.get(`${x},${y}`);
        const [r, g, b] = c ? rgb(c) : [0, 0, 0];
        return [r, g, b, c ? 255 : 0];
      },
      // shade falls on brick only: there are no steps behind this podium to darken
      dim: (x, y, k) => {
        const c = cells.get(`${x},${y}`);
        if (c)
          cells.set(
            `${x},${y}`,
            `#${rgb(c)
              .map((v) =>
                Math.round(v * k)
                  .toString(16)
                  .padStart(2, "0"),
              )
              .join("")}`,
          );
      },
    },
    PLINTHS,
    PALETTES.day,
    "day",
  );
  // one stone tread under all three
  for (let x = 0; x < W; x++) {
    cells.set(`${x},${FOOT}`, "#e2dccf");
    cells.set(`${x},${FOOT + 1}`, "#b9b09d");
  }
  return cells;
}

const INK: Record<string, string> = {
  h: "#56627a", // head
  e: "#f08a24", // eye
  w: "#eef0f3", // cere
  b: "#2f3440", // beak
  g: "#3f8f78", // neck, green side
  v: "#7d5a94", // neck, violet side
  l: "#c3ccd8", // lit back
  a: "#9da9ba", // body
  d: "#434d60", // wing bars
  t: "#66738a", // tail
  f: "#d9575f", // feet
};
const sprite = (rows: string[]): Cells => {
  const cells: Cells = new Map();
  rows.forEach((row, y) => {
    [...row].forEach((k, x) => {
      if (INK[k]) cells.set(`${x},${y}`, INK[k]);
    });
  });
  return cells;
};
const BODY = sprite([
  "",
  "",
  "",
  "",
  "......llaa",
  "....lllaaaaa",
  "..lllaadaaaaa",
  "ttttaadaadaaa",
  "ttt.aadaadaa",
  "......aaaaa",
  ".......f.f",
  ".......ff.ff",
]);
const HEAD = sprite([
  ".........hhh",
  "........hhehw",
  "........hhhhbb",
  ".........ggg",
  ".........gggv",
  "..........vvv",
]);

export function EmptyPodium() {
  return (
    <svg
      className="px-empod"
      viewBox={`0 0 ${W} ${FOOT + 2}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="404: the podium is empty, except for a pigeon in first place"
    >
      <Paths cells={podium()} />
      <g transform="translate(33 5)">
        <g className="bird">
          <Paths cells={BODY} />
          <g className="head">
            <Paths cells={HEAD} />
          </g>
        </g>
      </g>
    </svg>
  );
}

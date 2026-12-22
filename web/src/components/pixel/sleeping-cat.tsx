import { cn } from "@/lib/utils";
import "./sleeping-cat.css";

// The runner's white cat (features/run/run-art.ts), asleep on a ledge: chin on its paws, one paw and the tail hanging
// over. Drawn for this site. One letter is one cell, 4 CSS px like the hero's. The page is white and so is the cat, so
// every filled cell's empty neighbours become an outline.
const INK: Record<string, string> = {
  w: "#ffffff",
  s: "#dde3f0", // undersides
  g: "#b9c2d8", // stripes
  e: "#97a3c0", // the line between head and body
  i: "#ffc2c4", // ears and cheeks
  p: "#ee7f95", // nose
  k: "#262b3d", // closed eyes
  o: "#66708f", // outline
};
/** the row the ledge runs under; what follows hangs over it */
const LEDGE = 12;
const CAT = [
  "....w......w..................",
  "...www....www.................",
  "...wiww..wwiw.................",
  "...wwwwggwwww....wwggwwgg.....",
  "..wwwwwggwwwwwewwwwggwwggwww..",
  ".wwwwwwwwwwwwwewwwwggwwggwwww.",
  ".wwkwwkwwkwwkwwewwwwgwwwgwwwww",
  ".wwwkkwwwwkkwwwewwwwwwwwwwwwww",
  ".wiiwwwppwwwiiwewwwwwwwwwwwwww",
  "..wwwwwwwwwwwwewwwwwwwwwwwwwww",
  "..wsswwwwwwssewwwwsssssswwwwww",
  ".wwwwewwwwwsewwwwssssssswwwwww",
  "..wwws...................wwws.",
  "..wwws...................wwws.",
  "...ws....................ggws.",
];
const TIP = [
  "........................wwws..",
  ".......................wwws...",
  ".......................www....",
];
/** the back's columns and the rows that rise with a breath */
const BACK = 15;
const CHEST = 8;

type At = (x: number, y: number) => string | undefined;
const W = CAT[0].length;
const ALL = [...CAT, ...TIP];
const cell: At = (x, y) => {
  const c = ALL[y]?.[x];
  return c && c !== "." ? c : undefined;
};
const breath: At = (x, y) =>
  x >= BACK && y <= CHEST ? cell(x, y + 1) : cell(x, y);

/** one path per colour, outline included, for the cells `keep` lets through */
function Paths({
  at,
  keep,
}: {
  at: At;
  keep: (x: number, y: number) => boolean;
}) {
  const d: Record<string, string> = {};
  for (let y = -2; y <= ALL.length; y++)
    for (let x = -1; x <= W; x++) {
      const own = at(x, y);
      const edge =
        !own && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1));
      // along the ledge the card's own line is the edge
      const rests = y === LEDGE && !at(x - 1, y) && !at(x + 1, y);
      const c = own ?? (edge && !rests ? "o" : undefined);
      if (c && keep(x, y)) d[c] = `${d[c] ?? ""}M${x} ${y}h1v1h-1z`;
    }
  return Object.entries(d).map(([c, path]) => (
    <path key={c} fill={INK[c]} d={path} />
  ));
}

const tip = (x: number, y: number) => y >= CAT.length && x > 18;
const back = (x: number, y: number) => x >= BACK && y <= CHEST + 1;
const Z = "M0 0h4v1h-4zM2 1h1v1h-1zM1 2h1v1h-1zM0 3h4v1h-4z";

/** Lies on its parent's top edge: the parent sets `position: relative` and where along that edge (sleeping-cat.css). */
export function SleepingCat({ className }: { className?: string }) {
  return (
    <figure className={cn("px-cat", className)} aria-hidden="true">
      <svg
        viewBox={`-1 -2 ${W + 2} ${ALL.length + 3}`}
        style={{ "--under": ALL.length + 1 - LEDGE } as React.CSSProperties}
        shapeRendering="crispEdges"
        focusable="false"
      >
        <Paths at={cell} keep={(x, y) => !tip(x, y) && !back(x, y)} />
        <g className="in">
          <Paths at={cell} keep={back} />
        </g>
        <g className="out">
          <Paths at={breath} keep={back} />
        </g>
        <g className="tip">
          <Paths at={cell} keep={tip} />
        </g>
        {[0, 1, 2].map((i) => (
          <path key={i} className="z" d={Z} />
        ))}
      </svg>
    </figure>
  );
}

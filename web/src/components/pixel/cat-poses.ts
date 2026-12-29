// Every picture of the activity card's cat (cat-life.ts), drawn for this site on its 4 px grid. One letter is one cell.
// The head is drawn once and changes its face; bodies go under it. `foot` is the row the ground runs under, `mid` the
// column that stays put when one picture follows another.
import { ASLEEP, BACK, CHEST, HANG, TIP } from "./cat-asleep";
import { CAT, LEGS, UPPER } from "./cat-side";

export const INK: Record<string, string> = {
  ...CAT,
  o: "#66708f", // outline
  t: "#5aa9e6", // tears and sweat
  h: "#ee5d7a", // hearts, an open mouth
};

export type Pose = { rows: string[]; foot: number; mid: number };
/** one picture and how long it stays, in ms */
export type Frame = { pose: Pose; ms: number };

type Part = [rows: string[], x: number, y: number];

/** parts laid over each other, later ones on top; "." lets what is under it through */
function lay(w: number, h: number, ...parts: Part[]): string[] {
  const grid = Array.from({ length: h }, () => Array<string>(w).fill("."));
  for (const [rows, px, py] of parts)
    rows.forEach((row, y) => {
      [...row].forEach((c, x) => {
        if (c !== "." && grid[y + py]?.[x + px]) grid[y + py][x + px] = c;
      });
    });
  return grid.map((r) => r.join(""));
}

/* ---- from the front ---- */

const EARS = [
  "..w........w..",
  ".www......www.",
  ".wiww....wwiw.",
  ".wwwwwggwwwww.",
  "wwwwwwggwwwwww",
];
// out to the sides, two cells past the cheeks: fear, pain
const EARS_FLAT = [
  "..................",
  "..................",
  ".....wwwwwwww.....",
  ".wwwwwwwggwwwwwww.",
  "wwiiwwwwggwwwwiiww",
];
const CHIN = [".wwwwwwwwwwww.", "..sswwwwwwss.."];
const FACES = {
  open: [
    "wwwwwwwwwwwwww",
    "wwkkwwwwwwkkww",
    "wwkkwwwwwwkkww",
    "wiiwwwppwwwiiw",
  ],
  shut: [
    "wwwwwwwwwwwwww",
    "wwwwwwwwwwwwww",
    "wkkkwwwwwwkkkw",
    "wiiwwwppwwwiiw",
  ],
  glad: [
    "wwwwwwwwwwwwww",
    "wwkwwwwwwwwkww",
    "wkwkwwwwwwkwkw",
    "wiiwwwppwwwiiw",
  ],
  cross: [
    "wkwwwwwwwwwwkw",
    "wwkkwwwwwwkkww",
    "wwkkwwwwwwkkww",
    "wiiwwwppwwwiiw",
  ],
  afraid: [
    "wkkkwwwwwwkkkw",
    "wkwkwwwwwwkwkw",
    "wkkkwwwwwwkkkw",
    "wwwwwwppwwwwww",
  ],
  hurt: [
    "wkwkwwwwwwkwkw",
    "wwkwwwwwwwwkww",
    "wkwkwwwwwwkwkw",
    "wiiwwwppwwwiiw",
  ],
  sad: ["wwwkwwwwwwkwww", "wwkwwwwwwwwkww", "wkkkwwwwwwkkkw", "wttwwwppwwwttw"],
  sob: ["wwwkwwwwwwkwww", "wwkwwwwwwwwkww", "wkkkwwwwwwkkkw", "wwttwwppwwttww"],
};
const MOUTH = [".wwwwwhhwwwww."];
const FROWN = [".wwwwwkkwwwww.", "..sswkwwkwss.."];
const TEARS = [".wttwwkkwwttw.", "..stwkwwkwts.."];
const TEARS_2 = [".ttwwwkkwwwtt.", "..sswkwwkwss.."];

type Face = keyof typeof FACES;
const head = (face: Face, chin: string[] = CHIN, ears = EARS) => {
  const rest = [...FACES[face], ...chin, ...CHIN.slice(chin.length)];
  return ears === EARS
    ? [...ears, ...rest]
    : [...ears, ...rest.map((row) => `..${row}..`)];
};
/** heads sit on the same column whether or not their ears stick out */
const on = (top: string[], x: number, y: number): Part => [
  top,
  x - (top[0].length - 14) / 2,
  y,
];

const SIT = [
  "...eewwwwee...",
  "..wwwwwwwwww..",
  ".wwwwwsswwwww.",
  ".wwwwsssswwww.",
  ".gwwwsssswwwg.",
  ".wwwwesseewww.",
  ".wwwwewwewwww.",
];
const TAIL = ["....", "..ww", "...w", "..ww", ".www", "www."];
const TAIL_2 = ["....", "....", "..ww", "..ww", ".www", "www."];

const W = 26;
const H = 26;
const front = (top: string[], tail = TAIL, up = 0, ...more: Part[]): Pose => ({
  rows: lay(
    W,
    H,
    [tail, 18, 20 - up],
    [SIT, 6, 19 - up],
    on(top, 6, 8 - up),
    ...more,
  ),
  foot: H,
  mid: 13,
});

// a front leg up beside the cheek: tipped out, then upright
const PAW = [
  "....www",
  "....wpw",
  "...wwww",
  "...www.",
  "..www..",
  ".www...",
  "www....",
  "ww.....",
];
const PAW_2 = [
  "..www..",
  "..wpw..",
  "..www..",
  "..www..",
  "..ww...",
  ".www...",
  "www....",
  "ww.....",
];
const HEART = ["h.h", "hhh", ".h."];
const DROP = [".t", "tt", "tt"];

const sit = front(head("open"));
const blink = front(head("shut"));
const flick = front(head("open"), TAIL_2);
// the tail rests behind, so the paw has that side to itself
const wave = (paw: string[]) => front(head("glad"), [], 0, [paw, 18, 14]);
const glad = (up: number, hx: number, hy: number) =>
  front(head("glad", MOUTH), up ? TAIL_2 : TAIL, up, [HEART, hx, hy]);
const cross = (tail: string[]) => front(head("cross", FROWN), tail);
const cry = (face: Face, chin: string[]) =>
  front(head(face, chin, EARS_FLAT), TAIL_2);

/** held by the scruff: a cat is longer than it looks */
const LONG = [
  "...eewwwwee...",
  "...wwwwwwww...",
  "..wwwwwwwwww..",
  ".wwwwsssswwww.",
  ".wwwwsssswwww.",
  ".ww.wssssw.ww.",
  "....wssssw....",
  "....wssssw....",
  "...gwssssww...",
  "...wwsssswg...",
  "...wwwsswww...",
];
const hang = (legs: string[], tail: number, sweat: number): Pose => ({
  rows: lay(
    W,
    30,
    [["ww", "ww", "ww", ".ww"], tail, 21],
    [LONG, 6, 11],
    [legs, 6, 22],
    on(head("afraid", FROWN, EARS_FLAT), 6, 0),
    [DROP, 23, sweat],
  ),
  foot: 28,
  mid: 13,
});
const HANG_LEGS = [
  ["...www..www...", "...ww....ww...", "...ww....ww...", "...pw....wp..."],
  ["..www...www...", "..ww....ww....", ".ww.....ww....", ".pw.....wp...."],
  ["...www...www..", "....ww....ww..", "....ww.....ww.", "....pw.....wp."],
];

/** dropped: paws out, tail up */
const falling = (k: number): Pose => ({
  rows: lay(
    W,
    24,
    [k ? ["ww.", ".ww", ".ww"] : [".ww", ".ww", "ww."], 18, 9],
    [
      [
        "ww..eewwwwee..ww",
        "wwwwwwwwwwwwwwww",
        "..wwwwsssswwww..",
        "...wwwsssswww...",
        "..wwwwsssswwww..",
        k ? "www....ww....www" : ".www........www.",
        k ? "pw............wp" : "wp............pw",
      ],
      5,
      14,
    ],
    on(head("afraid", MOUTH, EARS_FLAT), 6, 3),
  ),
  foot: 22,
  mid: 13,
});

/** flat on the ground */
const splat: Pose = {
  rows: lay(
    32,
    12,
    [
      [
        "......ggwwwwwwwwwwwwgg......",
        "...wwwwwwwwwwwwwwwwwwwwww...",
        "wwwwwwwwwwwwwwwwwwwwwwwwwwww",
        "pwwwwwsssssssssssssssswwwwwp",
      ],
      2,
      8,
    ],
    on(head("hurt", FROWN, EARS_FLAT).slice(2), 9, 3),
  ),
  foot: 12,
  mid: 16,
};

/* ---- from the side, facing right ---- */

const side = (legs: string[]): Pose => ({
  rows: lay(27, 16, [UPPER, 0, 0], [legs, 0, 13]),
  foot: 16,
  mid: 13,
});
const STEP = [
  "....www......www...........",
  "....www......www...........",
  "....ww.......ww............",
];
const stand = side(LEGS.a);

/** the stretch after a nap: chest down, rump up, mouth open */
const stretch = (yawn: boolean): Pose => ({
  rows: [
    "ww.........................",
    ".ww........................",
    "..ww.......................",
    "..wwwwww...................",
    ".wwwggwwgg...w........w....",
    ".wwwggwwggw.www......www...",
    ".wwwwgwwwgwwwiww....wwiw...",
    ".wwwwwwwwwwewwwwwggwwwww...",
    ".wwwwwwwwwwewwwwwggwwwwww..",
    yawn ? ".wwwwwwwwwwewkkkwwwwkkkww.." : ".wwwwwwwwwwewwwwwwwwwwwww..",
    yawn ? "..wwwsswwwwewiiwwppwwiiww.." : ".wwwwwwwwwwewkkkwwwwkkkww..",
    yawn ? "..www..sswwwwwwwhhhhwwww..." : "..wwwsswwwwewiiwwppwwiiww..",
    yawn ? "..www....swwwewwhhhhwww...." : "..www..sswwwwewwwwwwwww....",
    "..wwww....sswwwwwwwwwwwwww.",
  ],
  foot: 14,
  mid: 13,
});

/* ---- asleep, facing left, as the card draws it ---- */

const OFF_THE_LEDGE = [...ASLEEP, ...HANG, ...TIP];
type Dream = "peek" | "purr";
const PEEK: Record<Dream, Record<number, string>> = {
  peek: {
    6: ".wwkwwkwwwkkwwwewwwwgwwwgwwwww",
    7: ".wwwkkwwwwkkwwwewwwwwwwwwwwwww",
  },
  purr: {
    6: ".wwwkkwwwwkkwwwewwwwgwwwgwwwww",
    7: ".wwkwwkwwkwwkwwewwwwwwwwwwwwww",
  },
};
const dream = (
  kind: Dream,
  breath: boolean,
  heart?: [number, number],
): Pose => {
  const up = 6;
  const cat = OFF_THE_LEDGE.map((row, y) =>
    breath && y <= CHEST
      ? row.slice(0, BACK) + OFF_THE_LEDGE[y + 1].slice(BACK)
      : row,
  ).map((row, y) => {
    const eyes = PEEK[kind][y];
    return eyes ? eyes.slice(0, BACK) + row.slice(BACK) : row;
  });
  return {
    rows: lay(
      30,
      up + cat.length,
      [cat, 0, up],
      ...(heart ? [[HEART, ...heart] as Part] : []),
    ),
    foot: up + ASLEEP.length,
    mid: 15,
  };
};

const f = (ms: number, ...poses: Pose[]): Frame[] =>
  poses.map((pose) => ({ pose, ms }));

/** what the cat can do, each a loop of pictures */
export const ACTS = {
  peek: [...f(900, dream("peek", false)), ...f(900, dream("peek", true))],
  purr: f(
    260,
    dream("purr", false, [0, 3]),
    dream("purr", true, [0, 2]),
    dream("purr", false, [1, 1]),
    dream("purr", true),
  ),
  yawn: [
    ...f(260, stretch(false)),
    ...f(620, stretch(true)),
    ...f(200, stretch(false)),
  ],
  sit: [
    ...f(1300, sit),
    ...f(130, blink),
    ...f(700, sit),
    ...f(240, flick),
    ...f(500, sit),
  ],
  doze: [...f(420, blink), ...f(200, sit), ...f(700, blink)],
  wave: f(150, wave(PAW), wave(PAW_2)),
  happy: [
    ...f(130, glad(0, 1, 6)),
    ...f(110, glad(2, 1, 4)),
    ...f(130, glad(3, 1, 2)),
    ...f(110, glad(1, 22, 3)),
    ...f(200, glad(0, 22, 1)),
  ],
  cross: [...f(260, cross(TAIL)), ...f(200, cross(TAIL_2))],
  held: [
    ...f(150, hang(HANG_LEGS[0], 15, 1)),
    ...f(150, hang(HANG_LEGS[1], 14, 2)),
    ...f(150, hang(HANG_LEGS[0], 15, 3)),
    ...f(150, hang(HANG_LEGS[2], 16, 4)),
  ],
  fall: f(90, falling(0), falling(1)),
  splat: f(520, splat),
  crouch: f(160, stretch(false)),
  cry: [
    ...f(170, cry("sad", FROWN)),
    ...f(170, cry("sob", TEARS)),
    ...f(170, cry("sad", TEARS_2)),
  ],
  walk: f(110, side(LEGS.a), side(STEP), side(LEGS.b), side(STEP)),
  stand: f(200, stand),
  leap: f(200, side(LEGS.c)),
} satisfies Record<string, Frame[]>;
export type Act = keyof typeof ACTS;

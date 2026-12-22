import { ASLEEP, BACK, CHEST } from "@/components/pixel/cat-asleep";

// The runner's sprites, as maps on the scene's own grid (one letter = one scene cell). Filled shapes with light from the
// top left and edges in the object's own darkest tone, like the emblems. The cat is white, so it reads by
// day and by night; the one asleep on the activity card is the same cat.
export type Sprite = { rows: string[]; pal: Record<string, string> };

const CAT = {
  w: "#ffffff",
  s: "#dde3f0", // belly and undersides
  g: "#b9c2d8", // soft grey stripes
  e: "#97a3c0", // far legs, and the line between head and body
  i: "#ffc2c4", // ears and cheeks
  p: "#ee7f95", // nose
  k: "#262b3d", // eyes
};

// 27 wide: a wide face, a round body, short legs. The upper body is
// shared; the legs change per frame.
const UPPER = [
  "...............w......w....",
  "..............ww.....ww....",
  "..............wiw...wiw....",
  ".ww..........ewwwggggwwww..",
  "www..........ewwwwggwwwwww.",
  "wws.........ewwwwwwwwwwwwww",
  "ww...wwggwwgewwwkkwwwwkkwww",
  "www.wwwggwwgewwwkkwwwwkkwww",
  ".wwwwwwggwwgewwiiwwppwwiiww",
  "..wwwwwwwwwwwewwwwwwwwwwww.",
  "...wwwwwwwwwwwesswwwwwwss..",
  "...wwwwwwwwwwwwwwww........",
  "...wwsssssssswwwwww........",
];
const LEGS = {
  // gathered: all four under the body
  a: [
    ".....wwwee..eewww..........",
    "......wwwe..ewww...........",
    ".......ww....ww............",
  ],
  // pushing off: hind legs back
  b: [
    "..wwwe.......eewww.........",
    ".www..........eewww........",
    ".ww..............ww........",
  ],
  // stretched in the air
  c: [
    ".wwww..........wwwww.......",
    "wwee............eewww......",
    "...........................",
  ],
  // landing on the front legs
  d: [
    "...www.ee....eewww.........",
    "...ww...e....e..ww.........",
    "...ww............ww........",
  ],
};
const run = (legs: string[]): Sprite => ({
  rows: [...UPPER, ...legs],
  pal: CAT,
});
export const CAT_RUN = [run(LEGS.a), run(LEGS.b), run(LEGS.c), run(LEGS.d)];
export const CAT_JUMP = run(LEGS.c);
export const CAT_FALL = run(LEGS.d);

/** flat to the ground: ears flattened, eyes narrowed, belly low, tail straight back */
const LOW = [
  "............wiww......wwiw.",
  "............wwwwwggggwwwwww",
  ".....wwwwggewwwwwggwwwwwwww",
  "....wwwggwwgewwwwwwwwwwwwww",
  "wwwwwwwggwwgewwkkkwwwwkkkww",
  "wwwwwwwwwwwwewwiiwwppwwiiww",
  "..wwwwwwwwwwwewwwwwwwwwwww.",
  "..wwssssssssswesswwwwwwss..",
];
export const CAT_DUCK: Sprite[] = [
  {
    rows: [
      ...LOW,
      "..www.ee....ee.www.........",
      "..ww............ww.........",
    ],
    pal: CAT,
  },
  {
    rows: [
      ...LOW,
      "...wwwe......ewww..........",
      "....ww........ww...........",
    ],
    pal: CAT,
  },
];

export const CAT_HURT: Sprite = {
  rows: [
    "...............w......w....",
    "..............ww.....ww....",
    "..............wiw...wiw....",
    ".ww..........ewwwggggwwww..",
    "www..........ewwwwggwwwwww.",
    "wws.........ewwwwwwwwwwwwww",
    "ww...wwggwwgewwkwkwwwkwkwww",
    "www.wwwggwwgewwwkwwwwwkwwww",
    ".wwwwwwggwwgewwiiwwppwwiiww",
    "..wwwwwwwwwwwewwwwwkkwwwww.",
    "...wwwwwwwwwwwesswwwwwwss..",
    "...wwwwwwwwwwwwwwww........",
    "...wwsssssssswwwwww........",
    "..wwwe.......eewww.........",
    ".www..........eewww........",
    ".ww..............ww........",
  ],
  pal: CAT,
};

/** The activity card's sleeping cat (components/pixel/cat-asleep.ts), mirrored to face the way it will run. On the flat
 * ghat there is no edge to hang over, so the tail lies on the stone behind it. Two frames: its back rises with a breath. */
const TAIL: Record<number, string> = { 9: "ww..", 10: "gww.", 11: ".gww" };
const asleep = (breath: boolean): Sprite => ({
  rows: ASLEEP.map((row, y) => {
    const cells = [...row].map((c, x) =>
      breath && x >= BACK && y <= CHEST ? ASLEEP[y + 1][x] : c,
    );
    return (TAIL[y] ?? "....") + cells.reverse().join("");
  }),
  pal: CAT,
});
export const CAT_SLEEP = [asleep(false), asleep(true)];

/** a stack of clay tea cups (bhar) */
export const CUPS: Sprite = {
  rows: [
    ".....rrrr.....",
    "....rtttts....",
    "....lcccds....",
    ".....lcds.....",
    ".....lcds.....",
    ".rrrr....rrrr.",
    "rttttsrrrttts.",
    "lcccds.lcccds.",
    ".lcds...lcds..",
    ".lcds...lcds..",
  ],
  pal: {
    r: "#f0a67c",
    t: "#7a3c1f",
    l: "#e08a5c",
    c: "#c96b40",
    d: "#a9522d",
    s: "#7f3a1d",
  },
};

/** the podium's brick, one stack with a lime coping */
export const BRICKS: Sprite = {
  rows: [
    "hhhhhhhhhhhhhs",
    "wwwwwwwwwwwwws",
    "llllmllllllmld",
    "rrrdmrrrrrdmrd",
    "mmmmmmmmmmmmmd",
    "lmllllllmlllld",
    "dmrrrrrdmrrrrd",
    "mmmmmmmmmmmmmd",
    "llllmllllllmld",
    "rrrdmrrrrrdmrd",
  ],
  pal: {
    h: "#fbf7ee",
    w: "#e9dfcb",
    s: "#c9baa0",
    l: "#e8896a",
    r: "#c9573a",
    m: "#c2aa8c",
    d: "#7d3220",
  },
};

/** a floating ledge of the same brick; 35 cells carries one week of squares */
export const LEDGE: Sprite = {
  rows: [
    `${"h".repeat(34)}s`,
    `${"lllllmllllllmllllllmllllllmlllllmll".slice(0, 34)}d`,
    `${"rrrrdmrrrrrdmrrrrrdmrrrrrdmrrrrdmrr".slice(0, 34)}d`,
    "d".repeat(35),
  ],
  pal: BRICKS.pal,
};

/** Kolkata's yellow taxi, the Ambassador, driving left (towards the cat) */
export const TAXI: Sprite = {
  rows: [
    ".............ee...............",
    ".........hhhhhhhhhh...........",
    "........hyyyyyyyyyyd..........",
    ".......hgGggdyGgggyyd.........",
    "......hggGggdyGggggyyd........",
    "..hhhhyyyyyyyyyyyyyyyyyhhhhh..",
    ".hyyyyyyyyyyyyyyyyyyyyyyyyyyd.",
    "wyyyyyyyyyynyyyyyynyyyyyyyyyyr",
    "wbbbbbbbbbbbbbbbbbbbbbbbbbbbbr",
    "cyydkkkdyyyyyyyyyyyyydkkkdyydc",
    "ccckktkkdddddddddddddkktkkdccc",
    "...kkkkk.............kkkkk....",
    "....kkk...............kkk.....",
  ],
  pal: {
    h: "#ffe486",
    y: "#fcc42c",
    d: "#c98a14",
    n: "#8a5c0c",
    b: "#2b58a8",
    g: "#7fa9bd",
    G: "#cfe6ee",
    k: "#26222a",
    t: "#b9bcc4",
    c: "#c7ccd4",
    w: "#fffbe2",
    r: "#c93a2c",
    e: "#5b4a2a",
  },
};

const CROW = {
  k: "#23242e",
  g: "#7b8096", // the house crow's grey neck
  l: "#474a5c", // light on the wing
  b: "#0f1016",
  e: "#ffffff",
};
/** a house crow, flying left: wings up, level, down. The body stays on the same rows, so only the wing beats */
export const CROWS: Sprite[] = [
  {
    rows: [
      "...........kk.......",
      "..........kkl.......",
      ".........kkkl.......",
      ".........kkkll......",
      "..kkkk..kkkkll......",
      ".kkekkkkkkkkll......",
      "bbkkkkggkkkkkkk.....",
      ".bbkkggggkkkkkkkkk..",
      "....gggkkkkkkkkkkkkk",
      "......kkkkkkk...kkkk",
      "........bb..........",
    ],
    pal: CROW,
  },
  {
    rows: [
      "....................",
      "....................",
      "....................",
      "....................",
      "..kkkk.....kkkkkkk..",
      ".kkekkkkkkkkkkllll..",
      "bbkkkkggkkkkkll.....",
      ".bbkkggggkkkkkkkkk..",
      "....gggkkkkkkkkkkkkk",
      "......kkkkkkk...kkkk",
      "........bb..........",
    ],
    pal: CROW,
  },
  {
    rows: [
      "....................",
      "....................",
      "....................",
      "....................",
      "..kkkk..............",
      ".kkekkkkkkk.........",
      "bbkkkkggkkkkkkk.....",
      ".bbkkgggllkkkkkkkk..",
      "....ggglllkkkkkkkkkk",
      "......kkllkkk...kkkk",
      "........lkkk........",
      ".........lkkk.......",
      "..........kkk.......",
      "...........kk.......",
    ],
    pal: CROW,
  },
];

/** a Kolkata tram, one car, cream over maroon. The roof is what the cat runs on; the pole above it is behind the cat */
export const TRAM: Sprite = {
  rows: [
    "............................................kk..........................",
    "..........................................kk............................",
    "........................................kk..............................",
    "......................................kk................................",
    "....................................kk..................................",
    "..hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh..",
    ".cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccs.",
    ".ssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssss.",
    ".cGGcnGgggncGGgggcGGgggcGGgggcGGgggcGGgggcGGgggcGGgggcGGgggccnGgggncccs.",
    ".cGGcnGgggncGGgggcGGgggcGGgggcGGgggcGGgggcGGgggcGGgggcGGgggccnGgggncccs.",
    ".cggcnggggncGggggcGggggcGggggcGggggcGggggcGggggcGggggcGggggccnggggncccs.",
    ".cggcnggggncGggggcGggggcGggggcGggggcGggggcGggggcGggggcGggggccnggggncccs.",
    ".ccccnggggnccccccccccccccccccccccccccccccccccccccccccccccccccnggggncccc.",
    ".llllnnnnnnllllllllllllllllllllllllllllllllllllllllllllllllllnnnnnnllld.",
    ".mwwmnnnnnnmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmnnnnnnmmmd.",
    ".mmmmnnnnnnmyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyymnnnnnnmmmd.",
    ".dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd.",
    "......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk......",
    "............kttk....kttk........................kttk....kttk............",
    ".............kk......kk..........................kk......kk.............",
  ],
  pal: {
    h: "#fffaf0",
    c: "#f1e6cc",
    s: "#cbb994",
    g: "#5f8296",
    G: "#cfe6ee",
    n: "#5a2730",
    l: "#b5525c",
    m: "#94404b",
    d: "#64262f",
    y: "#e8c36a",
    w: "#fff3c4",
    k: "#2a262e",
    t: "#8b8e99",
  },
};

const CARD = {
  l: "#e6bf8b",
  c: "#cf9f66",
  d: "#a87642",
  k: "#6f4a26",
  t: "#f3e3c2",
  p: "#35b558",
};
/** a parcel on a string of its own; knocked from below, its flaps fall open */
export const PARCEL: Sprite = {
  rows: [
    "lllllttlllllk",
    "lccccttcccccd",
    "lccccttcccccd",
    "lccccttcccccd",
    "lcccccccccccd",
    "lccppcccccccd",
    "lccppcccttccd",
    "lcccccccttccd",
    "lcccccccccccd",
    "lcccccccccccd",
    "kdddddddddddk",
  ],
  pal: CARD,
};
export const PARCEL_OPEN: Sprite = {
  rows: [
    "lllllttlllllk",
    "lccccttcccccd",
    "lccccttcccccd",
    "lcccccccccccd",
    "lccppcccccccd",
    "lccppcccttccd",
    "lcccccccttccd",
    "lcccccccccccd",
    "kkkkkkkkkkkkk",
    "ld.........dd",
    "ld.........dd",
  ],
  pal: CARD,
};

/** ilish, the river's own fish */
export const FISH: Sprite = {
  rows: [
    ".....bbbb.....",
    "...bbllllbb..b",
    "..bllllllllbbb",
    ".kllwwwwwlllb.",
    ".llwwwwwwwwbbb",
    "..owwwwwwo...b",
    "....oooo......",
  ],
  pal: {
    b: "#5f7ea6",
    l: "#a9c1dc",
    w: "#f3f7fc",
    o: "#c3cede",
    k: "#1d2433",
  },
};

/** the few glyphs the score pops need, 3 by 5 */
export const GLYPHS: Record<string, string[]> = {
  "+": ["...", ".x.", "xxx", ".x.", "..."],
  "1": [".x.", "xx.", ".x.", ".x.", "xxx"],
  "2": ["xx.", "..x", ".x.", "x..", "xxx"],
  "3": ["xx.", "..x", ".x.", "..x", "xx."],
  "4": ["x.x", "x.x", "xxx", "..x", "..x"],
  "8": ["xxx", "x.x", "xxx", "x.x", "xxx"],
};

/** one day of contributions; the four are GitHub's greens, light to deep */
export const GREENS = ["#9be9a8", "#40c463", "#30a14e", "#216e39"];
export const BIT: Sprite = {
  rows: ["hhhhs", "haaas", "haaas", "haaas", "sssss"],
  pal: { h: "#8df0a4", a: "#35b558", s: "#1c7a38" },
};

/** a country boat on the river, as in the hero */
export const BOAT: Sprite = {
  rows: [
    ".....h.......",
    ".....hw......",
    ".....hww.....",
    ".....hwww....",
    ".....hwwww...",
    ".....hwwwwv..",
    ".....hwwwwwv.",
    ".....h.......",
    "h....h......h",
    "hhhhhhhhhhhhh",
    ".hhhhhhhhhhh.",
  ],
  pal: { h: "#17364f", w: "#fdfaf2", v: "#d9e2e6" },
};

export const ZED: Sprite = {
  rows: ["zzzz", "..z.", ".z..", "zzzz"],
  pal: { z: "#ffffff" },
};

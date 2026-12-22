// The runner's sprites, as maps on the scene's own grid (one letter = one scene cell). Filled shapes with light from the
// top left and edges in the object's own darkest tone, like the emblems. The cat is the one asleep on the activity card,
// in the same colours.
export type Sprite = { rows: string[]; pal: Record<string, string> };

const CAT = {
  o: "#f9a159", // ginger
  l: "#ffbd80", // lit back
  d: "#e67a35", // stripes, edges
  b: "#b85420", // far legs
  c: "#fce4b6", // cream
  w: "#ffffff",
  i: "#f7cdb8", // inner ear
  p: "#ef8096", // nose
  k: "#43210f", // eyes
};

// 24 wide. The upper body is shared; the legs change per frame.
const UPPER = [
  "...............o.....o..",
  ".o.............oi...io..",
  "oo.............oolololo.",
  "od............ooododooo.",
  "oo............oookcccko.",
  ".oo..llddllddlooccccpcc.",
  "..ooolodooddoooocwwwwww.",
  "....ooodoodooooooowwww..",
  "....oooooooooooooow.....",
  "....doocccccccooow......",
];
const LEGS = {
  // gathered: all four under the body
  a: [
    ".....ooo.....oob........",
    "......oob...ooob........",
    ".......wwb.ww.b.........",
  ],
  // pushing off: hind legs back
  b: [
    "...ooob.......ooob......",
    "..oob...........oob.....",
    ".ww..............ww.....",
  ],
  // stretched in the air
  c: [
    "..oooo........ooooo.....",
    "woob............bboow...",
    "........................",
  ],
  // landing on the front legs
  d: [
    "....ooob......oob.......",
    "....oo.b......obo.......",
    "...ww...b.....wwb.......",
  ],
};
const run = (legs: string[]): Sprite => ({
  rows: [...UPPER, ...legs],
  pal: CAT,
});
export const CAT_RUN = [run(LEGS.a), run(LEGS.b), run(LEGS.c), run(LEGS.d)];
export const CAT_JUMP = run(LEGS.c);
export const CAT_FALL = run(LEGS.d);

const DUCK_UPPER = [
  "...............o.....o..",
  "...............oi...io..",
  "...............oolololo.",
  "ooo..llddllddlooododooo.",
  "..oooldoddoddoookcccko..",
  "....oooooooooooocccpcc..",
  "....doocccccccooowwww...",
];
export const CAT_DUCK: Sprite[] = [
  {
    rows: [
      ...DUCK_UPPER,
      "...ooob......ooob.......",
      "..ww..........ww........",
    ],
    pal: CAT,
  },
  {
    rows: [
      ...DUCK_UPPER,
      ".....oob....oob.........",
      "......wwb...wwb.........",
    ],
    pal: CAT,
  },
];

export const CAT_HURT: Sprite = {
  rows: [
    ".o.............o.....o..",
    "oo.............oi...io..",
    "od.............oolololo.",
    "oo............ooododooo.",
    ".oo...........ookckckko.",
    "..oo.llddllddlooccccpcc.",
    "...oolodooddoooocwwkwww.",
    "....ooodoodooooooowwww..",
    "....oooooooooooooow.....",
    "....doocccccccooow......",
    "...ooob........ooob.....",
    "..oo.bb.........oobb....",
    ".ww...b...........wwb...",
  ],
  pal: CAT,
};

/** asleep, as on the activity card: curled, facing right */
export const CAT_SLEEP: Sprite = {
  rows: [
    "......oolloo............",
    "....olloddllo..o.....o..",
    "...oldooddoodo.oi...io..",
    "..oodooddoodooooolololo.",
    ".oooooooooooooooododooo.",
    ".oocccccccooooookkcckko.",
    ".oocccccccccoooocccpccc.",
    ".doooooooooowwoocwwwwwc.",
    "..dddoooooowwwwwwwwwww..",
  ],
  pal: CAT,
};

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
  g: "#5c6072", // the house crow's grey neck
  l: "#3b3e4d",
  b: "#0f1016",
  e: "#ffffff",
};
/** a house crow, flying left */
export const CROWS: Sprite[] = [
  {
    rows: [
      ".......lk.......",
      ".......lkk......",
      ".......llkk.....",
      "..kkk..llkkk....",
      ".kekggggllkkk...",
      "bbkkgggllkkkkkk.",
      "....gkkkkkkkkkkk",
      "......kkkkk...kk",
    ],
    pal: CROW,
  },
  {
    rows: [
      "................",
      "................",
      "..kkk...........",
      ".kekggggkkkkk...",
      "bbkkggglkkkkkkk.",
      "....ggllkkkkkkkk",
      "......llkkk...kk",
      ".......lkkk.....",
      "........lkk.....",
      ".........k......",
    ],
    pal: CROW,
  },
];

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

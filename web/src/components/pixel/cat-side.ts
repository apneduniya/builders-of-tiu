// Our white cat from the side, facing right: its colours, its body and its legs. Shared by the run at the foot of the
// page (features/run/run-art.ts) and the cat on the activity card when it gets up and walks (cat-poses.ts).
export const CAT = {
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
export const UPPER = [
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
export const LEGS = {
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

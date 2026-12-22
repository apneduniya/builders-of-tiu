// Our white cat asleep: chin on its paws, facing left. One letter is one cell; the colours are the runner's
// (features/run/run-art.ts). One drawing for both places it sleeps: on the activity card's line (sleeping-cat.tsx), and
// mirrored on the ghat before a run (run-art.ts).
export const ASLEEP = [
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
];
/** the back's first column and the last row that rises with a breath */
export const BACK = 15;
export const CHEST = 8;
/** what hangs over the edge it sleeps on: a paw and its tail */
export const HANG = [
  "..wwws...................wwws.",
  "..wwws...................wwws.",
  "...ws....................ggws.",
];
/** the end of the tail, drawn apart because it flicks */
export const TIP = [
  "........................wwws..",
  ".......................wwws...",
  ".......................www....",
];

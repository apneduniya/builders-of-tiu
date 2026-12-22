// What the cat makes of what happens to it (cat-life.ts), apart from the page so it can be tested.

/** a turn counts once the pointer has come back this far, so a passing mouse is never a stroke */
const BACK_PX = 12;
const WITHIN_MS = 1400;
const TURNS = 3;

type Axis = { dir: number; far: number; from: number };
const axis = (v: number): Axis => ({ dir: 0, far: v, from: v });

/** true when the pointer turns round */
function turned(a: Axis, v: number) {
  if (!a.dir) {
    if (Math.abs(v - a.from) >= BACK_PX) a.dir = Math.sign(v - a.from);
    a.far = v;
    return false;
  }
  if ((v - a.far) * a.dir > 0) {
    a.far = v;
    return false;
  }
  if (Math.abs(a.far - v) < BACK_PX) return false;
  a.dir = -a.dir;
  a.far = v;
  return true;
}

/** Petting is a pointer going back and forth over the cat: three turns inside 1.4 s. */
export function strokes() {
  let x: Axis | null = null;
  let y: Axis | null = null;
  let turns: number[] = [];
  return {
    /** true on the move that makes it petting */
    move(px: number, py: number, now: number) {
      if (!x || !y) {
        x = axis(px);
        y = axis(py);
        return false;
      }
      const tx = turned(x, px);
      const ty = turned(y, py);
      if (tx || ty) turns.push(now);
      turns = turns.filter((t) => now - t <= WITHIN_MS);
      if (turns.length < TURNS) return false;
      turns = [];
      return true;
    },
    stop() {
      x = y = null;
      turns = [];
    },
  };
}

/** Poked three times in six seconds, it has had enough. */
export function patience() {
  let pokes: number[] = [];
  return (now: number) => {
    pokes = pokes.filter((t) => now - t < 6000);
    pokes.push(now);
    if (pokes.length < 3) return true;
    pokes = [];
    return false;
  };
}

export type Ledge = { left: number; right: number; y: number };

/** Let go of at (x, y), feet first: its own ledge if that is underneath and on screen, else the foot of the window. */
export const landsOnLedge = (
  x: number,
  y: number,
  ledge: Ledge,
  screen: number,
) =>
  x >= ledge.left && x <= ledge.right && y <= ledge.y + 8 && ledge.y < screen;

export type Landing = "soft" | "hard" | "hurt";
/** how it takes a fall of so many pixels, on a screen this tall */
export const landing = (fell: number, screen: number): Landing =>
  fell > screen * 0.45 ? "hurt" : fell > 48 ? "hard" : "soft";

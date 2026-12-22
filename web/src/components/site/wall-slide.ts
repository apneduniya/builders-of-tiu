// The run's floor lies on the footer's wall, so while the cat runs the wall goes by with it. The game (run-game.ts) calls
// slideWall each frame; the wall (wall-view.tsx) says here what to move.
type Wall = { canvas: HTMLCanvasElement; shade: HTMLElement; period: number };
let wall: Wall | null = null;
let at = 0;
let dim = 0;

export function setWall(to: Wall | null) {
  wall = to;
  at = 0;
  dim = -1; // a redrawn wall keeps its shade until it is told again
}

/** `cam` CSS px along, and how far into the night (0 to 1). Null brings the name back to the middle. */
export function slideWall(cam: number | null, night: number) {
  if (!wall?.period) return;
  const { canvas, shade, period } = wall;
  const to = cam === null ? 0 : Math.round(cam) % period;
  if (to !== at) {
    canvas.toggleAttribute("data-home", cam === null);
    // the drawing repeats once, so home is whichever copy is nearer
    if (cam === null && at > period / 2) {
      canvas.style.transform = `translateX(${-period}px)`;
    } else canvas.style.transform = to ? `translateX(${-to}px)` : "";
    at = to;
  }
  const d = Math.round(night * 20) / 20;
  if (d !== dim) {
    shade.style.opacity = String(d * 0.62);
    dim = d;
  }
}

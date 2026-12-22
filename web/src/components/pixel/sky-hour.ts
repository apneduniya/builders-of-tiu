// One hour for both drawn scenes. The hero (river-boot.ts) and the run at the foot of the page (run-game.ts) are bundled
// apart, so the hour sits on the window: the hero notes it as its day turns, the run opens at it, and a run's own sunset
// is handed back, so scrolling up finds the river in the light the run ended in.
type Shared = Window & { __skyHour?: number };
const EVENT = "sky-hour";

/** the moment now showing (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight), or null before the hero has drawn */
export const skyHour = () => (window as Shared).__skyHour ?? null;

/** the hero, as its own day turns */
export function noteHour(u: number) {
  (window as Shared).__skyHour = u;
}

/** the run, while it turns the day */
export function moveHour(u: number) {
  noteHour(u);
  window.dispatchEvent(new Event(EVENT));
}

export function onHourMoved(fn: () => void) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

// The hero scene's day, after boat.dev: not the visitor's clock but a loop. The sun rises at the right, arcs up and sets
// behind the bridge; then the moon does the same. One turn takes CYCLE seconds and starts late in the afternoon, so a
// visitor sees the sun go down within the first quarter of a minute. `?sky=dawn|day|dusk|night` pins one moment.
export type Phase = "dawn" | "day" | "dusk" | "night";
export const PHASES: Phase[] = ["dawn", "day", "dusk", "night"];

/** seconds for one full day and night */
export const CYCLE = 150;
/** where the loop starts: late afternoon, the sun on its way down */
export const START = 0.41;
/** the moment each pinned phase shows (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight) */
export const PINNED: Record<Phase, number> = {
  dawn: 0.005,
  day: 0.25,
  dusk: 0.505,
  night: 0.75,
};

/** `?sky=night` pins a phase; `?sky=0.48` pins any moment of the loop (0 sunrise, 0.5 sunset), for review. */
export function pinnedMoment(): number | null {
  try {
    const q = new URLSearchParams(location.search).get("sky");
    if (!q) return null;
    if ((PHASES as string[]).includes(q)) return PINNED[q as Phase];
    const n = Number(q);
    if (Number.isFinite(n)) return ((n % 1) + 1) % 1;
  } catch {}
  return null;
}

/** For a pinned dusk or night, set the light-text state before first paint, so the hero never flashes ink on a dark sky. */
export const PHASE_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search).get("sky");if(q==="dusk"||q==="night")document.currentScript.parentElement.dataset.dark="1"}catch(e){}})()`;

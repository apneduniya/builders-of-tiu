// When each picture of a stepped, endless animation is due (step-loops.tsx). Whole milliseconds only: the parts of one
// drawing hide and show on the same tick, but their CSS percentages put those moments a hair apart (1.3333% of 3s is
// 39.999ms, the next part's delay 40ms), and a look taken in between would find the icon empty.

export type Steps = {
  /** page time at which the animation's own time was 0 */
  zero: number;
  delay: number;
  length: number;
  /** when in the cycle each picture starts, and what it looks like; the first is at 0 */
  steps: { at: number; look: string }[];
};

/** the picture due at `now`; how long until the next; and a time safely inside it, to set the animation to */
export function due(loop: Steps, now: number) {
  const time = Math.floor(now - loop.zero) - loop.delay;
  if (time < 0) return { look: null, wait: -time, time: 0 };
  const at = time % loop.length;
  let i = loop.steps.length - 1;
  while (loop.steps[i].at > at) i--;
  const from = loop.steps[i].at;
  const end = loop.steps[i + 1]?.at ?? loop.length;
  return {
    look: loop.steps[i].look,
    wait: end - at,
    time: loop.delay + time - at + (from + end) / 2,
  };
}

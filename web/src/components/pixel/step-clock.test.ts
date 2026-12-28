import { expect, test } from "bun:test";
import { due, type Steps } from "./step-clock";

// the emblems as anim.py writes them: a base picture that hides while n frames of `ms` each take their turn
const emblem = (
  ms: number,
  n: number,
  length: number,
  rest: boolean,
  lead = 0,
) => {
  const pct = (t: number) => Number(((t / length) * 100).toFixed(4)) / 100;
  const on = "visible";
  const off = "hidden";
  const part = (delay: number, marks: [number, string][]) => ({
    raw: marks,
    loop: {
      zero: 1000,
      delay,
      length,
      steps: marks.map(([o, look]) => ({ at: Math.round(o * length), look })),
    } as Steps,
  });
  const base: [number, string][] = [
    [0, on],
    [pct(ms), off],
  ];
  if (rest) base.push([pct(ms * (n + 1)), on]);
  return [
    part(lead, base),
    ...Array.from({ length: n }, (_, i) =>
      part(lead + ms * (i + 1), [
        [0, on],
        [pct(ms), off],
      ]),
    ),
  ];
};
const ICONS = {
  crown: emblem(40, 10, 3000, true),
  egg: emblem(70, 5, 3700, true),
  flame: emblem(110, 4, 550, false),
  tick: emblem(40, 10, 3000, true, 2600),
};

for (const [name, parts] of Object.entries(ICONS))
  test(`${name}: always exactly one picture, and the browser agrees`, () => {
    // from the second cycle on, when every part has started, at uneven fractions of a millisecond
    const { length, delay } = parts[0].loop;
    for (let t = delay + length; t < delay + length * 3; t += 0.37) {
      const now = 1000 + t;
      let ours = 0;
      let theirs = 0;
      for (const { raw, loop } of parts) {
        const d = due(loop, now);
        if (d.look === "visible") ours++;
        // what CSS would show with the animation set to the time we give it
        const at = ((d.time - loop.delay) % length) / length;
        if (raw.findLast(([o]) => o <= at)?.[1] === "visible") theirs++;
        expect(d.wait).toBeGreaterThan(0);
        // the next look at it is when its next picture starts, not later and not before
        const next =
          (Math.floor(now) - loop.zero - loop.delay + d.wait) % length;
        expect(loop.steps.some((s) => s.at === next)).toBe(true);
        expect(due(loop, now + d.wait - 1).look).toBe(d.look);
      }
      expect(ours).toBe(1);
      expect(theirs).toBe(1);
    }
  });

test("a part that has not started yet waits for its delay", () => {
  const loop = {
    zero: 0,
    delay: 80,
    length: 100,
    steps: [{ at: 0, look: "a" }],
  };
  expect(due(loop, 30)).toEqual({ look: null, wait: 50, time: 0 });
});

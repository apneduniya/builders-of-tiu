import { expect, test } from "bun:test";
import { landing, landsOnLedge, patience, strokes } from "./cat-mind";
import { ACTS, INK } from "./cat-poses";

test("every picture of the cat is a full grid in known colours", () => {
  for (const [act, frames] of Object.entries(ACTS))
    for (const { pose, ms } of frames) {
      expect(ms).toBeGreaterThan(0);
      for (const row of pose.rows) {
        expect(`${act} ${row.length}`).toBe(`${act} ${pose.rows[0].length}`);
        for (const c of row) expect(c === "." || c in INK).toBe(true);
      }
      // fits cat-life.ts's canvas (44 by 42, feet at 22, 34), outline and mirror image included
      expect(pose.foot).toBeLessThanOrEqual(33);
      expect(pose.rows.length - pose.foot).toBeLessThanOrEqual(7);
      expect(pose.mid).toBeLessThanOrEqual(20);
      expect(pose.rows[0].length - pose.mid).toBeLessThanOrEqual(20);
    }
});

test("asleep and peeking, only the eyes differ", () => {
  // the two pictures of a dream are the same cat, whichever way its eyes are
  const [peek] = ACTS.peek;
  const [purr] = ACTS.purr;
  const row = (rows: string[], y: number) => rows[6 + y]!;
  for (const y of [6, 7]) {
    const [a, b] = [row(peek!.pose.rows, y), row(purr!.pose.rows, y)];
    // the neck's line, right of the face
    expect(a.slice(13)).toBe(b.slice(13));
  }
});

test("back and forth is petting; passing over, trembling and slow turns are not", () => {
  const go = (xs: number[], every = 60) => {
    const s = strokes();
    return xs.map((x, i) => s.move(x, 0, i * every)).some(Boolean);
  };
  expect(go([0, 20, 40, 20, 0, 20, 40, 20])).toBe(true);
  expect(go([0, 20, 40, 60, 80, 100])).toBe(false);
  expect(go([0, 4, 0, 4, 0, 4, 0, 4, 0])).toBe(false);
  expect(go([0, 20, 40, 20, 0, 20, 40, 20], 700)).toBe(false);
});

test("the third poke in a row is one too many", () => {
  const ok = patience();
  expect([0, 1000, 2000, 3000].map(ok)).toEqual([true, true, false, true]);
  const calm = patience();
  expect([0, 5000, 10000].map(calm)).toEqual([true, true, true]);
});

test("it lands on its ledge only from above, and cries only after a long way down", () => {
  const ledge = { left: 1000, right: 1300, y: 460 };
  expect(landsOnLedge(1100, 300, ledge, 900)).toBe(true);
  expect(landsOnLedge(1100, 600, ledge, 900)).toBe(false);
  expect(landsOnLedge(500, 300, ledge, 900)).toBe(false);
  expect(landsOnLedge(1100, 300, { ...ledge, y: 1200 }, 900)).toBe(false);
  expect([10, 200, 700].map((d) => landing(d, 900))).toEqual([
    "soft",
    "hard",
    "hurt",
  ]);
});

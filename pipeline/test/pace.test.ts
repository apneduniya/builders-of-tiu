import { describe, expect, test } from "bun:test";
import { type Asked, Pace, REST, SLOW } from "../src/pace";

const MINUTE = 60_000;
const good: Asked = { ms: 4_600, ok: true, refused: false };
const slow: Asked = { ...good, ms: SLOW + 1 };
const lost: Asked = { ...good, ok: false };
const refused: Asked = { ...lost, refused: true };
const at = (off = false) => {
  const c = { t: Date.parse("2026-12-28T10:00:00Z") };
  return { c, pace: new Pace(() => c.t, off) };
};

describe("small looks, or everyone at once", () => {
  test("a slow or lost question now and then changes nothing", () => {
    const { pace } = at();
    for (let i = 0; i < 100; i++) pace.note(i % 8 === 0 ? slow : i % 4 === 0 ? lost : good);
    expect(pace.small).toBe(true);
  });
  test("one refusal is enough, and small looks come back 15 minutes after the last", () => {
    const { c, pace } = at();
    pace.note(refused);
    expect(pace.small).toBe(false);
    c.t += 10 * MINUTE;
    pace.note(refused);
    c.t += 14 * MINUTE;
    expect(pace.small).toBe(false);
    for (let i = 0; i < 17; i++) pace.note(good);
    c.t += MINUTE;
    expect(pace.small).toBe(true);
  });
  test("so are four slow or lost ones among ten, and it stays that way for as long as they go on", () => {
    for (const bad of [slow, lost]) {
      const { c, pace } = at();
      for (const q of [bad, good, bad, good, good, bad, good]) pace.note(q);
      expect(pace.small).toBe(true);
      pace.note(bad);
      expect(pace.small).toBe(false);
      for (let i = 0; i < 60; i++) {
        c.t += 2 * MINUTE;
        for (let k = 0; k < 17; k++) pace.note(bad);
        expect(pace.small).toBe(false);
      }
      c.t += REST.first;
      expect(pace.small).toBe(true);
    }
  });
  test("trouble that starts again as soon as small looks do keeps them off for longer each time, up to 4 hours", () => {
    const { c, pace } = at();
    const off: number[] = [];
    for (let i = 0; i < 7; i++) {
      pace.note(refused);
      const from = c.t;
      while (!pace.small) c.t += MINUTE;
      off.push((c.t - from) / MINUTE);
      c.t += MINUTE;
    }
    expect(off).toEqual([15, 30, 60, 120, 240, 240, 240]);
    c.t += 5 * 60 * MINUTE;
    pace.note(refused);
    c.t += REST.first;
    expect(pace.small).toBe(true);
  });
  test("SMALL_LOOKS=off: never", () => {
    const { c, pace } = at(true);
    expect(pace.small).toBe(false);
    c.t += 24 * 60 * MINUTE;
    expect(pace.small).toBe(false);
  });
});

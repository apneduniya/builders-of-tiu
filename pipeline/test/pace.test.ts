import { describe, expect, test } from "bun:test";
import { type Asked, Pace, REST, SLOW, trouble } from "../src/pace";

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
  test("one refusal is enough, and small looks come back 15 minutes later", () => {
    const { c, pace } = at();
    pace.note(refused);
    expect(pace.small).toBe(false);
    expect(pace.left).toBe(REST.first);
    c.t += 14 * MINUTE;
    expect(pace.small).toBe(false);
    c.t += MINUTE;
    expect(pace.small).toBe(true);
  });
  test("so are four slow or lost ones among ten", () => {
    for (const bad of [slow, lost]) {
      const { c, pace } = at();
      for (const q of [bad, good, bad, good, good, bad, good]) pace.note(q);
      expect(pace.small).toBe(true);
      pace.note(bad);
      expect(pace.small).toBe(false);
      c.t += REST.first;
      expect(pace.small).toBe(true);
    }
  });
  test("it says what went wrong", () => {
    const { pace } = at();
    for (const q of [good, slow, lost, lost, good, slow]) pace.note(q);
    expect(pace.why).toBe("2 without an answer, 2 slow, of 6 questions to GitHub");
    const other = at().pace;
    other.note(good);
    other.note(refused);
    expect(other.why).toBe("1 refused, of 2 questions to GitHub");
    expect(trouble([good, good])).toBe("");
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

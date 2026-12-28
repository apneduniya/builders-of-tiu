import { describe, expect, test } from "bun:test";
import { FIRST, Line, onlyMoved, REST } from "../src/line";

const line = () => {
  const at = { now: 1_000_000 };
  return { at, l: new Line(() => at.now) };
};
const keys = (l: Line, n = 6) => l.next(n).map(([k]) => k);

describe("the watcher's line", () => {
  test("people who asked for something go first, and on their own", () => {
    const { l } = line();
    l.add("old", { why: "longest ago" });
    l.add("pushed", { why: "GitHub" });
    expect(keys(l)).toEqual(["pushed", "old"]);
    l.add("joined", { why: "claims" });
    expect(keys(l)).toEqual(["joined"]);
    l.done("joined");
    expect(keys(l)).toEqual(["pushed", "old"]);
  });

  test("only those a look saw change are asked about in part; the rolling refresh and new people in full", () => {
    expect(onlyMoved(FIRST.map((why) => [why, { why }]), true)).toEqual(["GitHub", "LeetCode"]);
    expect(onlyMoved(FIRST.map((why) => [why, { why }]), false)).toEqual([]); // SHORT_FETCH=off
    // in line for the refresh, and then they push: in part now, in full when their turn comes again
    const { l } = line();
    l.add("both", { why: "longest ago" });
    l.add("both", { why: "GitHub" });
    expect(onlyMoved(l.next(6), true)).toEqual(["both"]);
  });

  test("a group that takes too long goes one by one, and only the slow one is left for hours", () => {
    const { at, l } = line();
    for (const k of ["a", "huge", "b"]) l.add(k, { why: "GitHub" });
    l.tooSlow(keys(l));
    expect(keys(l)).toEqual(["a"]);
    l.done("a");
    expect(keys(l)).toEqual(["huge"]);
    l.tooSlow(["huge"]);
    expect(keys(l)).toEqual(["b"]);
    l.done("b");
    // the next look sees them again: still left alone
    l.add("huge", { why: "GitHub" });
    expect(l.size).toBe(0);
    l.add("c", { why: "GitHub" });
    l.add("d", { why: "GitHub" });
    expect(keys(l)).toEqual(["c", "d"]); // together again
    at.now += REST.tooSlow + 1;
    expect(keys(l)).toContain("huge");
  });

  test("a huge account that did finish alone isn't asked again for hours", () => {
    const { l } = line();
    l.add("huge", { why: "GitHub" });
    l.done("huge", true);
    l.add("huge", { why: "GitHub" });
    expect(l.size).toBe(0);
  });

  test("someone who joins isn't kept waiting for an earlier failure, and is asked about again soon", () => {
    const { at, l } = line();
    l.add("x", { why: "GitHub" });
    l.tooSlow(["x"]);
    expect(l.size).toBe(0);
    l.add("x", { why: "claims" });
    expect(keys(l)).toEqual(["x"]);
    l.noAnswer("x");
    expect(l.size).toBe(0);
    at.now += REST.claims + 1;
    expect(keys(l)).toEqual(["x"]);
  });
});

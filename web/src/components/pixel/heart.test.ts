import { expect, test } from "bun:test";
import { drawHeart, REST } from "./heart-body";
import { Heart } from "./heart-life";

/** a path's cells, as text */
function cells(d: string) {
  const on = new Set<string>();
  for (const [, x, y, w, h] of d.matchAll(
    /M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+z/g,
  ))
    for (let j = 0; j < +h; j++)
      for (let i = 0; i < +w; i++) on.add(`${+x + i},${+y + j}`);
  return on;
}
const DT = 1 / 60;
const seeded =
  (s = 3) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

test("at rest: two lobes, a point and two upright eyes", () => {
  const { body, eyes } = drawHeart(REST);
  const b = cells(body);
  const e = cells(eyes);
  const rows = Array.from({ length: 12 }, (_, j) =>
    Array.from({ length: 12 }, (_, i) => {
      const at = `${i + 2},${j + 3}`;
      return e.has(at) ? "o" : b.has(at) ? "#" : ".";
    }).join(""),
  );
  expect(rows).toEqual([
    "..###..###..",
    "############",
    "############",
    "####o##o####",
    "####o##o####",
    "####o##o####",
    "############",
    "..########..",
    "..########..",
    "...######...",
    "....####....",
    ".....##.....",
  ]);
  expect(b.size + e.size).toBe(rows.join("").replaceAll(".", "").length);
});

test("left alone it blinks every 4 to 8 seconds and rests in between", () => {
  const h = new Heart(() => null, seeded());
  const at: number[] = [];
  let was = "open";
  let busy = 0;
  for (let i = 0; i < 60 * 60; i++) {
    const s = h.step(DT);
    if (s.pose.look !== "open" && was === "open") at.push(i * DT);
    was = s.pose.look;
    if (s.busy) busy++;
  }
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  expect(gaps.length).toBeGreaterThan(5);
  expect(Math.min(...gaps)).toBeGreaterThan(4);
  expect(Math.max(...gaps)).toBeLessThan(8.4);
  expect(busy / 3600).toBeLessThan(0.2);
});

test("every tap comes back to rest, and none repeats the one before", () => {
  const h = new Heart(() => null, seeded(9));
  let last = "";
  let highest = 0;
  for (let n = 0; n < 30; n++) {
    const name = h.tap(n % 2 ? 1 : -1);
    expect(name).not.toBe(last);
    last = name;
    let up = 0;
    const bodies = new Set<string>();
    for (let i = 0; i < 60 * 4; i++) {
      const { pose } = h.step(DT);
      up = Math.min(up, pose.dy);
      bodies.add(drawHeart(pose).body);
    }
    expect(up).toBeGreaterThan(-9);
    expect(bodies.size, name).toBeGreaterThan(3);
    highest = Math.min(highest, up);
    let end = h.step(DT);
    for (let i = 0; end.busy && i < 600; i++) end = h.step(DT);
    const { pose } = end;
    expect(Math.round(pose.dy) + Math.round(pose.dx)).toBe(0);
    expect(cells(drawHeart({ ...pose, look: "open" }).body).size).toBe(
      cells(drawHeart(REST).body).size,
    );
  }
  expect(highest).toBeLessThan(-3); // some of them jump
});

test("five quick taps make it dizzy", () => {
  const h = new Heart(() => null, seeded());
  const names = Array.from({ length: 5 }, () => {
    for (let i = 0; i < 12; i++) h.step(DT);
    return h.tap();
  });
  expect(names.at(-1)).toBe("dizzy");
  expect(names.slice(0, 4)).not.toContain("dizzy");
  expect(h.step(DT).pose.look).toBe("dizzy");
  const slow = new Heart(() => null, seeded());
  for (let n = 0; n < 8; n++) {
    expect(slow.tap()).not.toBe("dizzy");
    for (let i = 0; i < 60; i++) slow.step(DT);
  }
});

test("it looks at a pointer nearby, one cell, and not at one far away", () => {
  const eyesAt = (p: { x: number; y: number } | null) => {
    const h = new Heart(() => p, seeded());
    for (let i = 0; i < 40; i++) h.step(DT);
    return [...cells(drawHeart(h.step(DT).pose).eyes)][0];
  };
  expect(eyesAt(null)).toBe("6,6");
  expect(eyesAt({ x: -100, y: 0 })).toBe("5,6");
  expect(eyesAt({ x: 100, y: -100 })).toBe("7,5");
  expect(eyesAt({ x: 600, y: 0 })).toBe("6,6");
});

test("under reduced motion only its face answers", () => {
  const h = new Heart(() => null, seeded(), true);
  h.tap(0, "wobble");
  for (let i = 0; i < 30; i++) {
    const { pose } = h.step(DT);
    expect([pose.dx, pose.dy, pose.lean, pose.squash]).toEqual([0, 0, 0, 0]);
    expect(pose.look).toBe("happy");
  }
});

test("the eyes keep their distance at every lean", () => {
  const xs = (lean: number) => [
    ...new Set(
      [...cells(drawHeart({ ...REST, squash: 0.15, lean, dx: -1 }).eyes)].map(
        (c) => +c.split(",")[0]!,
      ),
    ),
  ];
  for (const twentyfourth of [-6, -1, 1, 6]) {
    const [l, r] = xs(twentyfourth / 24).sort((a, b) => a - b);
    // 4 or 5, whichever is centred in a body of this width
    expect(r! - l!).toBeGreaterThanOrEqual(4);
  }
});

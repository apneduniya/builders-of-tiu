import { describe, expect, test } from "bun:test";
import { createRenderer } from "./river-render";
import type { Geo } from "./river-scene";
import { CYCLE, START } from "./sky-phase";

// small on purpose: the same code paths as a real hero, in a fraction of the time
const plinths = (right: number, foot: number) =>
  [2, 1, 3].map((place, n) => {
    const h = [20, 16, 13][place - 1];
    return { x: right - 78 + n * 27, y: foot - h, w: 24, h, place };
  });
const SIZES: Record<string, Geo> = {
  ledge: {
    W: 200,
    H: 109,
    P: 4,
    hz: 60,
    gt: 100,
    ft: 100,
    ledge: true,
    textW: 90,
    textTop: 20,
    textBottom: 46,
    arc: 0.72,
    top: 12,
    plinths: plinths(195, 100),
  },
  desktop: {
    W: 200,
    H: 110,
    P: 4,
    hz: 60,
    gt: 80,
    ft: 98,
    textW: 90,
    textTop: 20,
    textBottom: 46,
    arc: 0.72,
    top: 12,
    plinths: plinths(195, 84),
  },
  phone: {
    W: 90,
    H: 120,
    P: 3,
    hz: 70,
    gt: 100,
    ft: 110,
    textW: 85,
    textTop: 20,
    textBottom: 50,
    arc: 0.26,
    top: 12,
    plinths: plinths(88, 102),
  },
};
const at = (t: number) => ({ u: (START + t / CYCLE) % 1, t });

describe("the hero scene's renderer", () => {
  for (const [name, geo] of Object.entries(SIZES)) {
    // the renderer only repaints cells that changed; whatever it skipped must already look right
    test(`${name}: a running scene matches one drawn from scratch, all day`, () => {
      const live = createRenderer(geo);
      let n = 0;
      for (let t = 0; t < CYCLE; t += n % 6 === 0 ? 12.3 : 0.07) {
        const full = n++ % 2 === 0;
        live.frame({ ...at(t), upper: full });
        if (!full || n % 6 !== 1) continue;
        const fresh = createRenderer(geo);
        fresh.frame(at(t));
        expect(
          Buffer.from(live.out.buffer).equals(Buffer.from(fresh.out.buffer)),
        ).toBe(true);
      }
    }, 30_000); // under a second alone, past Bun's 5 s on a busy machine

    test(`${name}: reports every row it changed`, () => {
      const r = createRenderer(geo);
      r.frame(at(10));
      for (const t of [10.07, 10.14, 12, 14, 40]) {
        const before = r.out.slice();
        const dirty = r.frame({ ...at(t), upper: t !== 10.07 });
        for (let y = 0; y < r.height; y++) {
          const from = y * r.width;
          const same = before
            .subarray(from, from + r.width)
            .every((v, x) => v === r.out[from + x]);
          if (!same) expect(dirty.some(([a, b]) => y >= a && y < b)).toBe(true);
        }
      }
    });

    test(`${name}: every pixel is opaque at every hour`, () => {
      const r = createRenderer(geo);
      for (const u of [0, 0.25, 0.5, 0.75]) {
        r.frame({ u, t: 5 });
        expect(r.out.every((v) => v >>> 24 === 255)).toBe(true);
      }
    });
  }

  test("at night no lamp hangs at the left edge above the bank (the bridge runs off the right edge)", () => {
    const geo = { ...SIZES.desktop, plinths: [] };
    const r = createRenderer(geo);
    r.frame({ u: 0.75, t: 3 });
    const lamp = 0xff8ad9ff; // #ffd98a
    let edge = 0;
    for (let y = 0; y < (geo.hz - 24) * geo.P; y++)
      for (let x = 0; x < 8 * geo.P; x++)
        if (r.out[y * r.width + x] === lamp) edge++;
    expect(edge).toBe(0);
    expect(r.out.includes(lamp)).toBe(true);
  });
});

import { describe, expect, test } from "bun:test";
import {
  CAT_BOX,
  day,
  type Input,
  newWorld,
  step,
  type World,
} from "./run-world";

const DT = 1 / 120;
const IDLE: Input = { jump: false, held: false, duck: false };
const copy = (w: World): World => ({
  ...w,
  things: w.things.map((o) => ({ ...o })),
  // looking ahead must not change the course
  rand: () => 0.5,
});

/** how long the cat lives if it does this now and then holds nothing */
function lives(w: World, act: Input, hold: number, view: number, ahead = 1.5) {
  const c = copy(w);
  for (let t = 0; t < ahead; t += DT) {
    step(c, t < hold ? { ...act, jump: act.jump && t === 0 } : IDLE, DT, view);
    if (c.dead) return t;
  }
  return ahead;
}

/** a player who sees a second and a half ahead, reacts every 50 ms, and does nothing unless it has to */
function play(seed: number, view: number, seconds: number) {
  const w = newWorld(seed);
  let act = IDLE;
  let until = 0;
  let pressed = false;
  for (let i = 0; i < seconds / DT && !w.dead; i++) {
    if (i % 6 === 0 && w.t >= until) {
      act = IDLE;
      const wait = lives(w, IDLE, 0, view);
      if (wait < 0.5) {
        const options: [Input, number][] = [
          [{ jump: true, held: true, duck: false }, 0.36],
          [{ jump: true, held: true, duck: false }, 0.12],
          [{ jump: false, held: false, duck: true }, 0.4],
          [{ jump: false, held: false, duck: true }, 0.7],
        ];
        let best = 0;
        for (const [a, hold] of options) {
          const s = lives(w, a, hold, view);
          if (s > best) {
            best = s;
            act = a;
            until = w.t + hold;
          }
        }
        // nothing clears it yet and there is still time: wait for the moment
        if (best < 1.2 && wait > 0.1) {
          act = IDLE;
          until = 0;
        }
        pressed = act.jump;
      }
    }
    step(w, { ...act, jump: pressed }, DT, view);
    pressed = false;
  }
  return w;
}

describe("the run", () => {
  test("ends if nobody jumps", () => {
    const w = newWorld(1);
    for (let i = 0; i < 1200 && !w.dead; i++) step(w, IDLE, DT, 300);
    expect(w.dead).toBe(true);
    expect(day(w)).toBeLessThan(10);
  });

  test("the course can always be run, on a wide screen and on a phone", () => {
    for (const view of [320, 118])
      for (let seed = 1; seed <= 6; seed++) {
        const w = play(seed, view, 90);
        expect({ seed, view, dead: w.dead, t: Math.round(w.t) }).toEqual({
          seed,
          view,
          dead: false,
          t: 90,
        });
      }
  });

  test("the cat can land on a taxi and a crow passes over a duck", () => {
    const w = newWorld(1);
    w.next = 1e9;
    w.things = [{ kind: "taxi", x: 20, y: 0, vx: 0, got: false }];
    w.y = 20;
    w.vy = -1;
    w.onGround = false;
    let stood = false;
    for (let i = 0; i < 60; i++) {
      step(w, IDLE, DT, 300);
      stood ||= w.onGround && w.y > 0;
    }
    expect(w.dead).toBe(false);
    expect(stood).toBe(true);

    for (const duck of [true, false]) {
      const c = newWorld(1);
      c.next = 1e9;
      c.things = [
        { kind: "crow", x: CAT_BOX.x1 + 10, y: 9, vx: -14, got: false },
      ];
      for (let i = 0; i < 120; i++) step(c, { ...IDLE, duck }, DT, 300);
      expect(c.dead).toBe(!duck);
    }
  });

  test("things stay on the course until they are past a wide screen's left edge", () => {
    const w = newWorld(1);
    w.next = 1e9;
    w.things = [{ kind: "ledge", x: 60, y: 30, vx: 0, got: false }];
    while (w.x < 60 + 230) step(w, IDLE, DT, 460, 235);
    expect(w.things.length).toBe(1);
    while (w.x < 60 + 240) step(w, IDLE, DT, 460, 235);
    expect(w.things.length).toBe(0);
  });

  test("a square is counted once", () => {
    const w = newWorld(1);
    w.next = 1e9;
    w.things = [{ kind: "bit", x: 25, y: 3, vx: 0, got: false }];
    for (let i = 0; i < 120; i++) step(w, IDLE, DT, 300);
    expect(w.bits).toBe(1);
  });
});

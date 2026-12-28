import { describe, expect, test } from "bun:test";
import {
  crowHeight,
  day,
  FULL,
  type Input,
  newWorld,
  PARCEL_Y,
  step,
  type World,
  ZOOM,
} from "./run-world";

const DT = 1 / 120;
const IDLE: Input = { jump: false, held: false, duck: false };
const copy = (w: World): World => ({
  ...w,
  // only what the cat could reach in that time
  things: w.things
    .filter((o) => o.kind !== "bit" && o.x > w.x - 80 && o.x < w.x + 280)
    .map((o) => ({ ...o })),
  next: 1e9,
  happened: [],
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
function play(seed: number, view: number, seconds: number, zoomies = false) {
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
        // nothing clears it yet and there is still time: wait for the moment. A jump lands within 0.8 s; what comes
        // after that is the next decision
        if (best < 0.95 && wait > 0.1) {
          act = IDLE;
          until = 0;
        }
        pressed = act.jump;
      }
    }
    step(w, { ...act, jump: pressed }, DT, view);
    pressed = false;
    // a course has to be fair without help
    w.spare = false;
    if (!zoomies) {
      w.week = 0;
      w.safe = 0;
    }
    w.happened.length = 0;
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

  for (const [screen, view] of [
    ["a wide screen", 320],
    ["a phone", 118],
  ] as const)
    for (let seed = 1; seed <= 8; seed++)
      test(`course ${seed} can be run for 90 s on ${screen}`, () => {
        const w = play(seed, view, 90);
        expect({ dead: w.dead, t: Math.round(w.t) }).toEqual({
          dead: false,
          t: 90,
        });
      }, 30_000);

  for (let seed = 1; seed <= 6; seed++)
    test(`course ${seed} can be picked up again after the zoomies`, () => {
      const w = play(seed, 118, 90, true);
      expect(Math.round(w.t)).toBe(90);
    }, 30_000);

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
      c.things = [{ kind: "crow", x: 120, y: 0, vx: -30, got: false }];
      for (let i = 0; i < 360; i++) step(c, { ...IDLE, duck }, DT, 300);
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

  const drop = (things: World["things"], y = 24) => {
    const w = newWorld(1);
    Object.assign(w, { next: 1e9, things, y, vy: -1, onGround: false });
    return w;
  };
  const thing = (kind: World["things"][number]["kind"], x: number, y = 0) => ({
    kind,
    x,
    y,
    vx: 0,
    got: false,
  });

  test("landing on cups smashes them and bounces, and a chain is worth more", () => {
    const w = drop([thing("cups", 12), thing("cups", 34)]);
    let up = -1e9;
    for (let i = 0; i < 160; i++) {
      step(w, IDLE, DT, 300);
      up = Math.max(up, w.vy);
    }
    expect(up).toBeGreaterThan(0); // it starts falling and nobody jumps
    expect(w.dead).toBe(false);
    expect(
      w.happened.filter((h) => h.what === "smash").map((h) => h.n),
    ).toEqual([1, 2]);
    expect(w.bits).toBe(3);
  });

  test("a jump under a parcel opens it once", () => {
    const w = newWorld(1);
    Object.assign(w, { next: 1e9, things: [thing("parcel", 14, PARCEL_Y)] });
    w.rand = () => 0.9;
    for (let i = 0; i < 120; i++)
      step(w, { jump: i === 0, held: true, duck: false }, DT, 300);
    expect(w.happened.filter((h) => h.what === "open").length).toBe(1);
    expect(w.bits).toBe(3);
  });

  test("a fish forgives one crash, not two", () => {
    const w = newWorld(1);
    Object.assign(w, { next: 1e9, spare: true });
    w.things = [thing("bricks", 30), thing("bricks", 190)];
    for (let i = 0; i < 240; i++) step(w, IDLE, DT, 300);
    expect(w.dead).toBe(false);
    expect(w.spare).toBe(false);
    for (let i = 0; i < 360; i++) step(w, IDLE, DT, 300);
    expect(w.dead).toBe(true);
  });

  test("a crow flies high at first and level at the end", () => {
    expect(crowHeight(200)).toBeGreaterThan(30);
    expect(crowHeight(50)).toBe(9);
  });

  test("a square is counted once", () => {
    const w = newWorld(1);
    w.next = 1e9;
    w.things = [{ kind: "bit", x: 25, y: 3, vx: 0, got: false }];
    for (let i = 0; i < 120; i++) step(w, IDLE, DT, 300);
    expect(w.bits).toBe(1);
  });

  test("every commit is a day on the streak", () => {
    const w = newWorld(1);
    const before = day(w);
    w.bits += 5;
    expect(day(w)).toBe(before + 5);
  });

  test("a full week starts the zoomies: things smash, commits double, and it ends safely", () => {
    const w = newWorld(1);
    Object.assign(w, { next: 1e9, week: FULL, pace: 62, speed: 62 });
    w.things = [thing("tram", 60), thing("bit", 150, 3)];
    for (let i = 0; i < 300; i++) step(w, IDLE, DT, 300);
    expect(w.dead).toBe(false);
    expect(w.happened.map((h) => h.what)).toEqual(["zoom", "bash", "bit"]);
    expect(w.bits).toBe(4);
    expect(w.week).toBe(0);
    while (w.zoom > 0) step(w, IDLE, DT, 300);
    expect(w.t).toBeCloseTo(ZOOM, 1);
    expect(w.safe).toBeGreaterThan(1);
  });

  test("a low crow has to be jumped, and says so in time", () => {
    for (const [act, dead] of [
      ["duck", true],
      ["jump", false],
    ] as const) {
      const w = newWorld(1);
      Object.assign(w, { next: 1e9, pace: 90, speed: 90 });
      w.things = [{ ...thing("crow", 190), vx: -30, low: true }];
      let warned = 0;
      for (let i = 0; i < 300 && !w.dead; i++) {
        const near = w.things[0] && w.things[0].x - w.x < 46;
        step(
          w,
          {
            jump: act === "jump" && near && w.onGround && w.air === 0,
            held: true,
            duck: act === "duck",
          },
          DT,
          118,
        );
        if (w.happened.some((h) => h.what === "caw")) warned += DT;
      }
      expect(w.dead).toBe(dead);
      if (dead) expect(warned).toBeGreaterThan(0.65);
    }
  });

  test("a taxi with a driver honks before it moves, and comes at the cat or brakes", () => {
    const met: number[] = [];
    for (const driver of ["go", "brake"] as const) {
      const w = newWorld(1);
      Object.assign(w, { next: 1e9, pace: 90, speed: 90 });
      w.things = [{ ...thing("taxi", 200), driver }];
      let warned = 0;
      while (!w.dead) {
        step(w, IDLE, DT, 118);
        const honked = w.happened.some((h) => h.what === "honk");
        if (honked) warned += DT;
        else expect(w.things[0].x).toBe(200);
      }
      expect(warned).toBeGreaterThan(0.75);
      met.push(w.things[0].x);
    }
    expect(met[0]).toBeLessThan(met[1] - 8);
    expect(met[0]).toBeGreaterThan(200 - 28);
  });

  test("the course comes in waves: some stretches are dense and some have nothing to hit", () => {
    const rush: number[] = []; // seconds between one group and the next
    for (let seed = 1; seed <= 10; seed++) {
      const w = newWorld(seed);
      const seen = new Set<World["things"][number]>();
      let [end, met, calm] = [0, 0, 0];
      while (w.t < 60) {
        step(w, IDLE, DT, 300);
        w.dead = false;
        const course = w.things.filter((o) => o.kind !== "bit");
        const laid = course.filter((o) => !seen.has(o)).map((o) => o.x);
        for (const o of course) seen.add(o);
        if (laid.length) {
          if (w.part === "rush") rush.push((Math.min(...laid) - end) / w.pace);
          end = Math.max(...laid);
        }
        if (course.some((o) => o.x > w.x - 5 && o.x < w.x + 20)) {
          calm = Math.max(calm, w.t - met);
          met = w.t;
        }
      }
      expect(calm, `seed ${seed}`).toBeGreaterThan(2.5);
    }
    const mean = rush.reduce((a, b) => a + b, 0) / rush.length;
    expect(mean).toBeLessThan(1.1);
  });
});

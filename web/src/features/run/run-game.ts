// Draws the run and feeds it the player's hands. Loaded only when the band comes near the screen (run-band.tsx). The rules
// are in run-world.ts, the backdrop in run-scene.ts. The world moves in whole CSS pixels and each sprite sits on them.
import { DARKNESS, lerp, lightAt, smooth } from "@/components/pixel/river-sky";
import { type Phase, pinnedMoment } from "@/components/pixel/sky-phase";
import * as art from "./run-art";
import { bake, buildScene, type Geo, type Scene, veil } from "./run-scene";
import {
  day,
  type Input,
  type Kind,
  newWorld,
  step,
  type World,
} from "./run-world";

export type RunState = "idle" | "play" | "pause" | "over";
type Hooks = {
  onCount: (day: number, bits: number) => void;
  onOver: (day: number, bits: number) => void;
};
type Sound = "jump" | "bit" | "hit" | "year";

const DT = 1 / 120;
/** seconds for one day and night while running, and the hour it starts at (0.25 is noon) */
const TURN = 84;
const FROM = 0.17;

/** how each hour's light falls on things near the cat */
const TINT: Record<Phase, { rgb: string; k: number } | undefined> = {
  day: undefined,
  dawn: { rgb: "#ffdccb", k: 0.6 },
  dusk: { rgb: "#e39aa4", k: 0.55 },
  night: { rgb: "#7d86c4", k: 0.55 },
};

const SPRITES = {
  run0: art.CAT_RUN[0],
  run1: art.CAT_RUN[1],
  run2: art.CAT_RUN[2],
  run3: art.CAT_RUN[3],
  jump: art.CAT_JUMP,
  fall: art.CAT_FALL,
  duck0: art.CAT_DUCK[0],
  duck1: art.CAT_DUCK[1],
  hurt: art.CAT_HURT,
  sleep: art.CAT_SLEEP,
  cups: art.CUPS,
  bricks: art.BRICKS,
  ledge: art.LEDGE,
  taxi: art.TAXI,
  crow0: art.CROWS[0],
  crow1: art.CROWS[1],
  crow2: art.CROWS[2],
  bit: art.BIT,
  boat: art.BOAT,
  zed: art.ZED,
};
type Name = keyof typeof SPRITES;

export function createRun(
  cv: HTMLCanvasElement,
  host: HTMLElement,
  hooks: Hooks,
) {
  const ctx = cv.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pinned = pinnedMoment();
  let geo: Geo = { W: 0, H: 0, P: 4, hz: 0, gy: 0, ft: 0, mist: 0 };
  let S: Scene | null = null;
  let beam: HTMLCanvasElement | null = null;
  let sprites = new Map<string, HTMLCanvasElement>();
  let catX = 0;
  let world: World = newWorld(1);
  let state: RunState = "idle";
  const input: Input = { jump: false, held: false, duck: false };
  let raf = 0;
  let last = 0;
  let acc = 0;
  let clock = 0;
  let hurtAt = 0;
  let onScreen = false;
  let dark = false;
  let shown = "";
  let sparks: { x: number; y: number; t: number; c: string }[] = [];
  let audio: AudioContext | null = null;
  let sound = false;

  // ---- sound: short square-wave blips, off until asked for ----
  const play = (what: Sound) => {
    if (!sound || !audio) return;
    const notes: Record<Sound, [number, number, number, number][]> = {
      jump: [[330, 620, 0, 0.09]],
      bit: [
        [880, 880, 0, 0.05],
        [1320, 1320, 0.05, 0.09],
      ],
      hit: [[220, 60, 0, 0.28]],
      year: [
        [523, 523, 0, 0.09],
        [659, 659, 0.09, 0.09],
        [784, 784, 0.18, 0.09],
        [1047, 1047, 0.27, 0.2],
      ],
    };
    for (const [f0, f1, at, len] of notes[what]) {
      const t = audio.currentTime + at;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + len);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + len);
    }
  };

  // ---- drawing ----
  const sprite = (n: Name, ph: Phase) => {
    const key = `${n}:${ph}`;
    let c = sprites.get(key);
    if (!c) {
      // a hull as dark as the river disappears at night
      const src =
        n === "boat" && ph === "night"
          ? { ...art.BOAT, pal: { h: "#7d8fc4", w: "#ffffff", v: "#d5d9ee" } }
          : SPRITES[n];
      const t = TINT[ph];
      // the cat and the squares keep most of their own colour at night: they are what you follow
      const own =
        n === "bit" || n === "zed" || SPRITES[n].pal === art.CAT_HURT.pal;
      c = bake(src, geo.P, t && own ? { ...t, k: t.k * 0.35 } : t);
      sprites.set(key, c);
    }
    return c;
  };

  const draw = () => {
    if (!ctx || !S) return;
    const { W, P, hz, gy, ft } = geo;
    const u = pinned ?? (FROM + (state === "idle" ? 0 : world.t / TURN)) % 1;
    const L = lightAt(u);
    const night = 1 - L.day;
    const mix = (fn: (ph: Phase) => void) => {
      ctx.globalAlpha = 1;
      fn(L.a);
      if (L.f > 0 && L.b !== L.a) {
        ctx.globalAlpha = L.f;
        fn(L.b);
      }
      ctx.globalAlpha = 1;
    };
    const near = L.f > 0.5 ? L.b : L.a;
    const scene = S;
    const cam = world.x; // cells the cat has run

    const shade = lerp(DARKNESS[L.a], DARKNESS[L.b], L.f);
    const nowDark = dark ? shade > 0.22 : shade > 0.3;
    if (nowDark !== dark) {
      dark = nowDark;
      host.toggleAttribute("data-dark", dark);
    }

    /** a repeating strip, `off` CSS px along */
    const strip = (
      img: HTMLCanvasElement,
      off: number,
      y: number,
      sy = 0,
      sh = img.height,
    ) => {
      const w = img.width;
      const o = ((Math.round(off) % w) + w) % w;
      for (let x = -o; x < W * P; x += w)
        ctx.drawImage(img, 0, sy, w, sh, x, y, w, sh);
    };

    mix((ph) => ctx.drawImage(scene.layers(ph).sky, 0, 0));

    // stars, then the sun or the moon crossing from right to left
    ctx.fillStyle = "#fff";
    for (const s of scene.stars) {
      // none behind the words
      if (s.x > catX - 3 && s.x < catX + 116 && s.y > 18) continue;
      const a = smooth(s.th, s.th + 0.15, night);
      if (a <= 0) continue;
      ctx.globalAlpha = a * (s.big ? 0.95 : 0.45);
      ctx.fillRect(s.x * P, s.y * P, P, P);
    }
    ctx.globalAlpha = 1;
    // on a phone the words span the sky, so the arc stays below them
    const ox = Math.round(W * lerp(0.9, 0.62, L.p));
    const oy = Math.round(
      hz - Math.sin(Math.PI * L.p) * hz * (W < 220 ? 0.34 : 0.62) + 3,
    );
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W * P, hz * P);
    ctx.clip();
    ctx.drawImage(
      L.moon ? scene.moon : scene.sun,
      (ox - scene.R) * P,
      (oy - scene.R) * P,
    );
    ctx.restore();

    ctx.globalAlpha = lerp(1, 0.3, night);
    for (const c of scene.clouds) {
      const span = W + 80;
      const x = c.x - clock * c.drift - cam * c.follow;
      ctx.drawImage(
        c.img,
        Math.round(((((x % span) + span) % span) - 60) * P),
        c.y * P,
      );
    }
    ctx.globalAlpha = 1;

    // the far bank, its lamps, and the river with the bank broken in it
    const bankOff = cam * 0.05 * P;
    mix((ph) => strip(scene.layers(ph).bank, bankOff, (hz - scene.BANK_H) * P));
    mix((ph) => {
      const w = scene.layers(ph).water;
      for (let y = 0; y < gy - hz; y++) {
        const d = y / (gy - hz);
        const drift = Math.sin(y * 2.4) * 2.2 * clock;
        strip(w, (cam * (0.05 + d * 0.22) + drift) * P, (hz + y) * P, y * P, P);
      }
    });
    const mirror = scene.layers(near).bank;
    const deep = Math.min(22, gy - hz);
    for (let y = 1; y < deep; y++) {
      ctx.globalAlpha = 0.42 * (1 - y / deep) ** 1.5;
      const sway = Math.round(
        Math.sin(y * 0.9 + clock * 1.7) * (0.6 + y * 0.07),
      );
      strip(
        mirror,
        bankOff + sway * P,
        (hz + y) * P,
        (scene.BANK_H - 1 - y) * P,
        P,
      );
    }
    if (night > 0.3) {
      ctx.fillStyle = "#ffd98a";
      const w = scene.BANK_W * P;
      const o = Math.round(bankOff) % w;
      scene.lights.forEach(([lx, ly], i) => {
        if (night < 0.35 + ((i * 37) % 60) / 100) return;
        for (let x = lx * P - o; x < W * P; x += w) {
          if (x < -P) continue;
          ctx.globalAlpha = 1;
          ctx.fillRect(x, (hz - scene.BANK_H + ly) * P, P, P);
          if (scene.BANK_H - ly < 7 && i % 2 === 0) {
            ctx.globalAlpha = 0.4;
            const sway = Math.round(Math.sin(lx + clock * 1.3) * 0.8) * P;
            ctx.fillRect(x + sway, (hz + scene.BANK_H - ly) * P, P, P * 3);
          }
        }
      });
    }
    ctx.globalAlpha = 1;

    // two country boats
    for (let i = 0; i < 2; i++) {
      const span = W + 60;
      const x =
        W * (0.44 + i * 0.42) -
        cam * (0.12 + i * 0.07) +
        clock * (i ? -0.9 : 0.8);
      const y = hz + 1 + i * 9 + (Math.sin(clock * 1.1 + i * 2) > 0.35 ? 1 : 0);
      const px = Math.round(((((x % span) + span) % span) - 30) * P);
      mix((ph) => ctx.drawImage(sprite("boat", ph), px, (y - 6) * P));
    }

    // the ghat
    mix((ph) => strip(scene.layers(ph).ground, cam * P, gy * P));

    // things on it
    const at = (x: number) => Math.round((catX + x - cam) * P);
    const put = (n: Name, x: number, foot: number) =>
      mix((ph) => {
        const c = sprite(n, ph);
        ctx.drawImage(c, at(x), Math.round((gy - foot) * P) - c.height);
      });
    const contact = (x: number, w: number, k: number) => {
      ctx.globalAlpha = k;
      ctx.fillStyle = "#1b1420";
      ctx.fillRect(at(x), gy * P, w * P, P);
      ctx.globalAlpha = 1;
    };
    // up, level, down, level
    const flap = ([0, 1, 2, 1] as const)[Math.floor(clock * 9) % 4];
    const wide: Record<Kind, number> = {
      cups: 14,
      bricks: 14,
      taxi: 30,
      crow: 20,
      ledge: 35,
      bit: 5,
    };
    for (const o of world.things) {
      if (o.got || o.x - cam > W - catX || o.x - cam < -catX - 40) continue;
      if (o.kind === "bit") {
        const bob = still.matches
          ? 0
          : Math.round(Math.sin(clock * 3 + o.x * 0.12) * 0.8);
        put("bit", o.x, o.y + bob);
      } else if (o.kind === "crow")
        put(`crow${flap}`, o.x, o.y - (flap === 2 ? 3 : 0));
      else {
        if (o.kind !== "ledge") contact(o.x + 1, wide[o.kind] - 1, 0.35);
        if (o.kind === "taxi" && beam && night > 0.4) {
          ctx.globalAlpha = smooth(0.4, 0.8, night);
          ctx.drawImage(beam, at(o.x) - beam.width, (gy - 9) * P);
          ctx.globalAlpha = 1;
        }
        put(o.kind, o.x, o.y);
      }
    }

    // the cat
    let n: Name = "sleep";
    let lift = world.y;
    if (state === "over") {
      n = "hurt";
      const t = clock - hurtAt;
      lift += t < 0.4 ? Math.sin((t / 0.4) * Math.PI) * 6 : 0;
    } else if (state !== "idle") {
      if (!world.onGround) n = world.vy > -40 ? "jump" : "fall";
      else if (world.ducking) n = Math.floor(cam / 8) % 2 ? "duck1" : "duck0";
      else {
        const f = Math.floor(cam / 8) % 4;
        n = (["run0", "run1", "run2", "run3"] as const)[f];
        if (f === 2) lift += 1;
      }
      if (world.ducking && !world.onGround) n = "duck0";
    }
    if (world.y < 20) contact(cam + 4, 17, 0.32 * (1 - world.y / 20));
    // while it hangs in the stretched pose the drawing has no feet on its last row
    put(n, cam, lift);
    if (state === "idle") {
      const zs = still.matches
        ? [0.35, 0.7]
        : [0, 1, 2].map((i) => (clock / 3.6 + i / 3) % 1);
      for (const z of zs) {
        ctx.globalAlpha = Math.min(1, Math.sin(z * Math.PI) * 1.3);
        const c = sprite("zed", "day");
        ctx.drawImage(
          c,
          at(cam + 24 + Math.round(z * 5)),
          Math.round(gy - 16 - Math.round(z * 11)) * P,
        );
      }
      ctx.globalAlpha = 1;
    }
    for (const s of sparks) {
      const k = (clock - s.t) / 0.28;
      ctx.fillStyle = s.c;
      for (const [dx, dy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const d = 1 + Math.round(k * 3);
        ctx.fillRect(at(s.x + dx * d), Math.round(gy - s.y - dy * d) * P, P, P);
      }
    }

    ctx.drawImage(scene.topMist, 0, 0);
    ctx.drawImage(scene.footMist, 0, ft * P);
  };

  // ---- time ----
  const advance = (dt: number) => {
    clock += dt;
    sparks = sparks.filter((s) => clock - s.t < 0.28);
    if (state !== "play") return;
    acc += dt;
    while (acc >= DT && state === "play") {
      acc -= DT;
      const { bits, onGround } = world;
      // kept until fully past the left edge, however wide the screen is
      step(world, input, DT, geo.W - catX, catX + 60);
      input.jump = false;
      if (onGround && !world.onGround && world.vy > 0) play("jump");
      if (!onGround && world.onGround)
        for (const dx of [5, 17])
          sparks.push({
            x: world.x + dx,
            y: world.y + 1,
            t: clock,
            c: "#fff6e4",
          });
      if (world.bits !== bits) {
        play("bit");
        sparks.push({
          x: world.x + 18,
          y: world.y + 9,
          t: clock,
          c: "#8df0a4",
        });
      }
      const d = day(world);
      const now = `${d}/${world.bits}`;
      if (now !== shown) {
        if (d === 365 && !shown.startsWith("365/")) play("year");
        shown = now;
        hooks.onCount(d, world.bits);
      }
      if (world.dead) {
        state = "over";
        hurtAt = clock;
        play("hit");
        hooks.onOver(d, world.bits);
      }
    }
  };
  const moving = () =>
    onScreen &&
    !document.hidden &&
    (state === "play" ||
      (state === "over" && clock - hurtAt < 0.6) ||
      (state !== "pause" && !still.matches));
  const frame = (now: number) => {
    raf = 0;
    const gap = now - last;
    // the sleeping scene needs far fewer frames than the run
    if (state === "play" || state === "over" || gap >= 64) {
      last = now;
      advance(Math.min(gap / 1000, 0.1));
      draw();
    }
    wake();
  };
  const wake = () => {
    if (!raf && moving()) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf) last = performance.now();
    wake();
  };

  const layout = () => {
    const st = getComputedStyle(host);
    const num = (v: string, d: number) =>
      Number.parseFloat(st.getPropertyValue(v)) || d;
    const P = num("--run-px", 4);
    const W = Math.ceil(host.clientWidth / P);
    const H = Math.ceil(host.clientHeight / P);
    if (S && W === geo.W && H === geo.H && P === geo.P) return;
    geo = {
      W,
      H,
      P,
      hz: Math.round(num("--run-horizon", 300) / P),
      gy: Math.round(num("--run-ground", 468) / P),
      ft: H - Math.round(num("--run-fade", 48) / P),
      mist: Math.round(num("--run-mist", 56) / P),
    };
    const text = host.querySelector("[data-run-edge]");
    const left = text
      ? text.getBoundingClientRect().left - host.getBoundingClientRect().left
      : 24;
    catX = Math.round(left / P);
    cv.width = W * P;
    cv.height = H * P;
    cv.style.width = `${W * P}px`;
    cv.style.height = `${H * P}px`;
    if (ctx) ctx.imageSmoothingEnabled = false;
    sprites = new Map();
    S = buildScene(geo);
    beam = veil(
      22,
      8,
      P,
      (x, y) => {
        const back = 21 - x;
        return Math.abs(y - 3.5 - back * 0.06) < 1 + back * 0.12
          ? 0.5 * (1 - back / 22)
          : 0;
      },
      [255, 226, 150],
    );
    draw();
    host.dataset.drawn = "";
  };

  layout();
  const ro = new ResizeObserver(layout);
  ro.observe(host);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    kick();
  });
  io.observe(host);
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  still.addEventListener("change", onVis);

  return {
    start(seed: number) {
      world = newWorld(seed);
      state = "play";
      acc = 0;
      shown = "";
      sparks = [];
      Object.assign(input, { jump: false, held: false, duck: false });
      // paint the other hours' light one at a time now, so sunset doesn't stall the run
      (["dusk", "night", "dawn"] as Phase[]).forEach((ph, i) => {
        setTimeout(() => S?.layers(ph), 60 + i * 120);
      });
      kick();
    },
    pause() {
      if (state === "play") state = "pause";
      draw();
    },
    resume() {
      if (state !== "pause") return;
      state = "play";
      Object.assign(input, { jump: false, held: false, duck: false });
      kick();
    },
    jump(down: boolean) {
      if (down && !input.held) input.jump = true;
      input.held = down;
    },
    duck(down: boolean) {
      input.duck = down;
    },
    setSound(on: boolean) {
      sound = on;
      if (on) {
        audio ??= new AudioContext();
        void audio.resume();
        play("bit");
      }
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = -1;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      still.removeEventListener("change", onVis);
      void audio?.close();
    },
  };
}
export type Run = ReturnType<typeof createRun>;

// Draws the run and feeds it the player's hands. Loaded only when the band comes near the screen (run-band.tsx). The rules
// are in run-world.ts, the backdrop in run-scene.ts. The world moves in whole CSS pixels and each sprite sits on them.

import { moveHour, skyHour } from "@/components/pixel/sky-hour";
import { DARKNESS, lerp, lightAt, smooth } from "@/components/pixel/sky-model";
import { type Phase, pinnedMoment, START } from "@/components/pixel/sky-phase";
import { slideWall } from "@/components/site/wall-slide";
import * as art from "./run-art";
import { bake, buildScene, type Geo, type Scene, veil } from "./run-scene";
import {
  day,
  FULL,
  type Happening,
  type Input,
  type Kind,
  newWorld,
  step,
  type World,
  ZOOM,
} from "./run-world";

export type RunState = "idle" | "play" | "pause" | "over";
export type Count = {
  day: number;
  bits: number;
  spare: boolean;
  /** squares of the week filled, 0 to 7; during the zoomies they run out again */
  week: number;
  zoom: boolean;
};
type Hooks = {
  onCount: (now: Count) => void;
  onOver: (day: number, bits: number) => void;
};
type Sound =
  | "jump"
  | "bit"
  | "hit"
  | "year"
  | "smash"
  | "stomp"
  | "open"
  | "meow"
  | "zoom"
  | "bash"
  | "honk"
  | "caw";
/** a loose bit of something: a shard, a feather, dust */
type Fleck = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  t: number;
  life: number;
  c: string;
  size: number;
};
/** a sprite or a number on its way out */
type Leaving = {
  x: number;
  y: number;
  t: number;
  name?: Name;
  text?: string;
};

const DT = 1 / 120;
/** ms from one picture of the sleeping scene to the next, at least: 15 a second on a 60 Hz screen */
const REST = 64;
/** seconds for one day and night while running; it starts from the hour the hero shows (sky-hour.ts) */
const TURN = 84;
/** ms a new size has to hold before the scene is built for it */
const SETTLE = 150;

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
  sleep0: art.CAT_SLEEP[0],
  sleep1: art.CAT_SLEEP[1],
  cups: art.CUPS,
  bricks: art.BRICKS,
  ledge: art.LEDGE,
  taxi: art.TAXI,
  tram: art.TRAM,
  parcel: art.PARCEL,
  opened: art.PARCEL_OPEN,
  fish: art.FISH,
  crow0: art.CROWS[0],
  crow1: art.CROWS[1],
  crow2: art.CROWS[2],
  bit: art.BIT,
  boat: art.BOAT,
  zed: art.ZED,
  mark: art.MARK,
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
  let geo: Geo = { W: 0, H: 0, P: 4, hz: 0, gy: 0, mist: 0 };
  let S: Scene | null = null;
  let beam: HTMLCanvasElement | null = null;
  let sprites = new Map<string, HTMLCanvasElement>();
  let catX = 0;
  // the picture before the first run is the start of that run, so nothing on the ghat changes places at Play
  let world: World = newWorld(Math.floor(Math.random() * 1e9));
  let lastDay = 1;
  let state: RunState = "idle";
  const input: Input = { jump: false, held: false, duck: false };
  let raf = 0;
  let nap = 0;
  let last = 0;
  let acc = 0;
  let clock = 0;
  let hour = START;
  let hurtAt = 0;
  let onScreen = false;
  /** the band may have a new size that the scene isn't built for yet */
  let stale = false;
  let settling = 0;
  let dark = false;
  let shown = "";
  let flecks: Fleck[] = [];
  let leaving: Leaving[] = [];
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
      smash: [
        [1500, 500, 0, 0.05],
        [900, 260, 0.03, 0.09],
      ],
      stomp: [
        [260, 140, 0, 0.06],
        [420, 760, 0.05, 0.1],
      ],
      open: [
        [392, 392, 0, 0.06],
        [523, 523, 0.06, 0.06],
        [784, 784, 0.12, 0.12],
      ],
      meow: [
        [520, 880, 0, 0.12],
        [880, 560, 0.12, 0.24],
      ],
      zoom: [
        [440, 880, 0, 0.1],
        [660, 1320, 0.08, 0.1],
        [880, 1760, 0.16, 0.18],
      ],
      bash: [[300, 90, 0, 0.12]],
      honk: [
        [466, 466, 0, 0.09],
        [466, 466, 0.13, 0.14],
      ],
      caw: [
        [700, 420, 0, 0.1],
        [660, 380, 0.13, 0.12],
      ],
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
        n === "bit" ||
        n === "zed" ||
        n === "mark" ||
        SPRITES[n].pal === art.CAT_HURT.pal;
      c = bake(src, geo.P, t && own ? { ...t, k: t.k * 0.35 } : t);
      sprites.set(key, c);
    }
    return c;
  };

  const draw = () => {
    if (!ctx || !S) return;
    const { W, P, hz, gy } = geo;
    // only a run turns the day here; the rest of the time the light is the hero's
    if (state !== "play") hour = skyHour() ?? hour;
    const u = pinned ?? hour;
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
    // the footer's wall under it goes by at the same pace, in the same light
    slideWall(state === "play" || state === "pause" ? cam * P : null, shade);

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
    const wide: Record<Kind, number> = {
      cups: 14,
      bricks: 14,
      taxi: 30,
      tram: 72,
      parcel: 13,
      crow: 20,
      ledge: 35,
      bit: 5,
    };
    for (const o of world.things) {
      if (o.got && o.kind !== "parcel") continue;
      if (o.x - cam > W - catX || o.x - cam < -catX - 80) continue;
      if (o.kind === "bit") {
        const bob = still.matches
          ? 0
          : Math.round(Math.sin(clock * 3 + o.x * 0.12) * 0.8);
        put("bit", o.x, o.y + bob);
      } else if (o.kind === "crow") {
        // wings beat hard while it holds its height and spread out for the glide down; the body rises on each downbeat
        const gliding = o.x - cam > 72 && o.x - cam < 138;
        const beat = Math.floor(clock * (gliding ? 5 : 14) + o.vx) % 4;
        const f = gliding ? 1 : ([0, 1, 2, 1] as const)[((beat % 4) + 4) % 4];
        put(
          `crow${f}`,
          o.x,
          Math.round(o.y) - (f === 2 ? 3 : 0) + (f === 2 ? 1 : 0),
        );
        if (o.y < 26) contact(o.x + 4, 11, 0.24 * (1 - o.y / 30));
      } else if (o.kind === "parcel") {
        const bob = still.matches
          ? 0
          : Math.round(Math.sin(clock * 2.2 + o.x) * 0.9);
        put(o.got ? "opened" : "parcel", o.x, o.y + (o.got ? 0 : bob));
      } else {
        if (o.kind !== "ledge") contact(o.x + 1, wide[o.kind] - 1, 0.35);
        // it flashes its lights as it honks
        const flash = o.cue !== undefined && o.cue < 0.5 && !still.matches;
        if (o.kind === "taxi" && beam && (night > 0.4 || flash)) {
          ctx.globalAlpha =
            flash && Math.floor(o.cue! * 12) % 2 === 0
              ? 1
              : smooth(0.4, 0.8, night);
          ctx.drawImage(beam, at(o.x) - beam.width, (gy - 9) * P);
          ctx.globalAlpha = 1;
        }
        put(o.kind, o.x, o.y);
      }
      if (o.cue !== undefined && o.cue < 0.7) put("mark", o.x + 1, o.y + 14);
    }

    // the zoomies: a contribution graph streaming out behind, as long as the time left
    if (world.zoom > 0 && state !== "idle") {
      const long = Math.ceil((world.zoom / ZOOM) * 11);
      const beat = still.matches ? 0 : Math.floor(cam / 10);
      for (let i = 0; i < long; i++)
        for (let row = 0; row < 3; row++) {
          // ragged towards the end, like days with nothing in them
          if (i > long - 4 && (i * 5 + row * 3) % 4 < i - long + 4) continue;
          const wave = (((beat + i) >> 1) & 1) === 0 ? 0 : 1;
          ctx.fillStyle = art.GREENS[(i * 7 + row * 5 + ((i * row) % 3)) % 4];
          ctx.fillRect(
            at(cam + 1 - i * 5),
            Math.round(gy - world.y - 13 + row * 4 + wave) * P,
            4 * P,
            3 * P,
          );
        }
    }

    // on a phone the cat runs at the screen's edge and its trail is out of sight, so the week rides above it instead
    if (world.zoom > 0 && state !== "idle" && catX < 30) {
      const n = Math.ceil((world.zoom / ZOOM) * 7);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = art.GREENS[i % 2];
        ctx.fillRect(
          at(cam + 1 + i * 4),
          Math.round(gy - world.y - 23) * P,
          3 * P,
          3 * P,
        );
      }
    }

    // shards and feathers fly behind the cat, never over its face
    for (const f of flecks) {
      const k = clock - f.t;
      ctx.fillStyle = f.c;
      const y = Math.max(0, f.y + f.vy * k - f.g * k * k);
      ctx.fillRect(
        at(f.x + f.vx * k),
        Math.round(gy - 1 - y) * P,
        f.size * P,
        P,
      );
    }

    // the cat
    let n: Name = clock % 3.6 < 1.8 ? "sleep0" : "sleep1";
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
    if (state === "idle") contact(cam + 2, 31, 0.32);
    else if (world.y < 20) contact(cam + 4, 17, 0.32 * (1 - world.y / 20));
    // forgiven: it blinks for as long as nothing can hurt it
    if (world.safe <= 0 || Math.floor(clock * 14) % 2 === 0) put(n, cam, lift);
    if (state === "idle") {
      const zs = still.matches
        ? [0.35, 0.7]
        : [0, 1, 2].map((i) => (clock / 3.6 + i / 3) % 1);
      for (const z of zs) {
        ctx.globalAlpha = Math.min(1, Math.sin(z * Math.PI) * 1.3);
        const c = sprite("zed", "day");
        ctx.drawImage(
          c,
          at(cam + 28 + Math.round(z * 5)),
          Math.round(gy - 16 - Math.round(z * 11)) * P,
        );
      }
      ctx.globalAlpha = 1;
    }
    for (const s of leaving) {
      const k = clock - s.t;
      if (s.name === "fish")
        put("fish", cam + 6, world.y + 18 + Math.min(6, k * 30));
      else if (s.name) put(s.name, s.x + k * 30, s.y + 60 * k - 260 * k * k);
      if (s.text) {
        const top = Math.round(world.y + 14 + Math.min(8, k * 36));
        [...s.text].forEach((ch, i) => {
          art.GLYPHS[ch]?.forEach((row, y) => {
            for (let x = 0; x < 3; x++) {
              if (row[x] !== "x") continue;
              const px = at(cam + s.x + i * 4 + x);
              const py = (gy - top + y) * P;
              ctx.fillStyle = dark ? "#ffffff" : "#0e2a3e";
              ctx.fillRect(px, py, P, P);
            }
          });
        });
      }
    }
    ctx.drawImage(scene.topMist, 0, 0);
  };

  // ---- what the rules report, as something to see and hear ----
  const scatter = (
    n: number,
    x: number,
    y: number,
    colours: string[],
    push: number,
    g: number,
    life: number,
    size = 1,
  ) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      flecks.push({
        x,
        y,
        vx: Math.cos(a) * push * (0.5 + Math.random()) + world.speed * 0.3,
        vy: Math.abs(Math.sin(a)) * push * (0.6 + Math.random()),
        g,
        t: clock,
        life: life * (0.7 + Math.random() * 0.6),
        c: colours[i % colours.length],
        size: 1 + (i % 3 === 0 ? size - 1 : 0),
      });
    }
  };
  const react = (h: Happening) => {
    // beside the cat's ears, travelling with it
    const say = (text = `+${h.n}`) =>
      leaving.push({ x: 28, y: 0, t: clock, text });
    if (h.what === "jump") {
      play("jump");
      scatter(4, h.x + 6, h.y, ["#fff6e4"], 14, 30, 0.22);
    } else if (h.what === "land")
      scatter(5, h.x + 13, h.y, ["#fff6e4", "#e6d6b8"], 20, 40, 0.24);
    else if (h.what === "bit") {
      play("bit");
      scatter(4, h.x + 2, h.y + 2, ["#8df0a4", "#35b558"], 22, 20, 0.26);
    } else if (h.what === "smash") {
      play("smash");
      const { r, c, d, s } = art.CUPS.pal;
      scatter(16, h.x + 7, 4, [r, c, d, s], 46, 150, 0.55, 2);
      say();
    } else if (h.what === "stomp") {
      play("stomp");
      leaving.push({ x: h.x, y: h.y, t: clock, name: "crow0" });
      scatter(
        10,
        h.x + 9,
        h.y + 4,
        ["#23242e", "#474a5c", "#7b8096"],
        26,
        14,
        0.7,
        2,
      );
      say();
    } else if (h.what === "open") {
      play("open");
      scatter(
        8,
        h.x + 6,
        h.y,
        ["#8df0a4", "#35b558", "#1c7a38"],
        34,
        90,
        0.5,
        2,
      );
      say();
    } else if (h.what === "fish") {
      play("open");
      leaving.push({ x: h.x, y: h.y, t: clock, name: "fish" });
    } else if (h.what === "zoom") {
      play("zoom");
      scatter(18, h.x + 13, h.y + 7, art.GREENS, 60, 90, 0.6, 2);
      say("x2");
    } else if (h.what === "bash") {
      play("bash");
      const pal =
        h.kind === "crow"
          ? ["#23242e", "#474a5c", "#7b8096"]
          : Object.values(
              {
                cups: art.CUPS,
                bricks: art.BRICKS,
                taxi: art.TAXI,
                tram: art.TRAM,
              }[h.kind as "cups" | "bricks" | "taxi" | "tram"].pal,
            );
      const w = h.kind === "tram" ? 60 : h.kind === "taxi" ? 24 : 10;
      for (let i = 0; i < w; i += 12)
        scatter(12, h.x + 6 + i, h.y + 6, pal, 56, 130, 0.6, 3);
      say();
    } else if (h.what === "honk" || h.what === "caw") play(h.what);
    else if (h.what === "saved") {
      play("meow");
      scatter(
        12,
        h.x + 13,
        h.y + 8,
        ["#a9c1dc", "#f3f7fc", "#5f7ea6"],
        40,
        90,
        0.5,
        2,
      );
    }
  };

  // ---- time ----
  const advance = (dt: number) => {
    clock += dt;
    flecks = flecks.filter((f) => clock - f.t < f.life);
    leaving = leaving.filter((s) => clock - s.t < 0.6);
    if (state !== "play") return;
    acc += dt;
    if (state === "play" && pinned === null) {
      hour = (hour + dt / TURN) % 1;
      moveHour(hour);
    }
    while (acc >= DT && state === "play") {
      acc -= DT;
      // kept until fully past the left edge, however wide the screen is
      step(world, input, DT, geo.W - catX, catX + 80);
      input.jump = false;
      for (const h of world.happened) react(h);
      world.happened.length = 0;
      const d = day(world);
      const zoom = world.zoom > 0;
      const week = zoom
        ? Math.ceil((world.zoom / ZOOM) * 7)
        : Math.floor((world.week / FULL) * 7);
      const now = `${d}/${world.bits}/${world.spare}/${week}/${zoom}`;
      if (now !== shown) {
        // every hundred days, and a full year; commits can carry the count past the day itself
        const past = (n: number) => lastDay < n && d >= n;
        if (past(Math.floor(d / 100) * 100) || past(365)) play("year");
        lastDay = d;
        shown = now;
        hooks.onCount({
          day: d,
          bits: world.bits,
          spare: world.spare,
          week,
          zoom,
        });
      }
      if (world.dead) {
        state = "over";
        hurtAt = clock;
        play("hit");
        hooks.onOver(d, world.bits);
      }
    }
  };
  /** in play, and while the cat is hurt */
  const lively = () =>
    state === "play" || (state === "over" && clock - hurtAt < 0.8);
  const moving = () =>
    onScreen &&
    !document.hidden &&
    (lively() || (state !== "pause" && !still.matches));
  const frame = (now: number) => {
    raf = 0;
    const gap = now - last;
    // the sleeping scene, and the one a crash leaves behind, need far fewer frames than the run
    if (lively() || gap >= REST) {
      last = now;
      advance(Math.min(gap / 1000, 0.1));
      draw();
    }
    wake();
  };
  const wake = () => {
    clearTimeout(nap);
    nap = 0;
    if (raf || !moving()) return;
    // at rest, it naps until just before the frame that draws: every frame asked for costs the browser a round of its own,
    // even when nothing is drawn
    const left = lively() ? 0 : REST - 8 - (performance.now() - last);
    if (left > 1) nap = window.setTimeout(wake, left);
    else raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf && !nap) last = performance.now();
    wake();
  };

  const layout = () => {
    const st = getComputedStyle(host);
    const num = (v: string, d: number) =>
      Number.parseFloat(st.getPropertyValue(v)) || d;
    const P = num("--run-px", 4);
    const W = Math.ceil(host.clientWidth / P);
    const H = Math.ceil(host.clientHeight / P);
    // leaving the page: the band has no size any more, and there is nothing to draw
    if (!W || !H) return;
    if (S && W === geo.W && H === geo.H && P === geo.P) return;
    geo = {
      W,
      H,
      P,
      hz: Math.round(num("--run-horizon", 300) / P),
      gy: Math.round(num("--run-ground", 468) / P),
      mist: Math.round(num("--run-mist", 56) / P),
    };
    // the words or, in play, the score: whichever is showing
    const text = host.querySelector("[data-run-edge]:not([hidden])");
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

  const settle = () => {
    // off screen it waits until the band is back
    if (!stale || !onScreen) return;
    clearTimeout(settling);
    stale = false;
    layout();
  };

  layout();
  // building the scene is slow, and a window being dragged has a new size every frame. Until it holds still the old picture
  // stays, and any part of the band it doesn't reach shows the plain colours behind it (run.css)
  const ro = new ResizeObserver(() => {
    if (!S) return layout();
    stale = true;
    clearTimeout(settling);
    settling = window.setTimeout(settle, SETTLE);
  });
  ro.observe(host);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    settle();
    // a paused or still scene draws no frames of its own, and the hour may have moved on
    if (onScreen) draw();
    kick();
  });
  io.observe(host);
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  still.addEventListener("change", onVis);

  return {
    start(seed: number) {
      if (state !== "idle") world = newWorld(seed);
      state = "play";
      lastDay = 1;
      acc = 0;
      shown = "";
      flecks = [];
      leaving = [];
      play("meow");
      Object.assign(input, { jump: false, held: false, duck: false });
      // paint the other hours' light one at a time now, so a change of light doesn't stall the run
      (["dusk", "night", "dawn", "day"] as Phase[]).forEach((ph, i) => {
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
      slideWall(null, 0);
      clearTimeout(nap);
      cancelAnimationFrame(raf);
      raf = -1;
      ro.disconnect();
      clearTimeout(settling);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      still.removeEventListener("change", onVis);
      void audio?.close();
    },
  };
}
export type Run = ReturnType<typeof createRun>;

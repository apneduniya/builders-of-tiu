// The page's half of the hero scene: measures the hero, makes the canvas, hands it to the engine (river-engine.ts) and
// tells it when to run. It has no React in it, because it also runs as an inline script at the end of the hero
// (river-inline.ts): the scene starts while the page is still loading, and river-sky.tsx picks it up later.
import type { Plinth } from "./podium-art";
import type { Engine, FromRiver, ToRiver } from "./river-engine";
import type { Geo } from "./river-scene";
import { noteHour, onHourMoved, skyHour } from "./sky-hour";
import { pinnedMoment } from "./sky-phase";

export type River = {
  readonly paused: boolean;
  setPaused(to: boolean): void;
  stop(): void;
};
/** the hero section, once a scene has been started in it */
export type RiverHost = HTMLElement & { __river?: River };

const KEY = "sky-paused";
/** steps of the ghat (river-scene.ts) */
const STEPS = 4;

/** the hero's layout in scene cells; the CSS variables on .px-sky hold the scene's proportions */
function measure(host: HTMLElement): Geo | null {
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height) return null;
  const style = getComputedStyle(host);
  const num = (v: string, d: number) =>
    Number.parseFloat(style.getPropertyValue(v)) || d;
  const P = Math.round(num("--sky-px", 4));
  const W = Math.ceil(width / P);
  const H = Math.ceil(height / P);
  const hz = Math.round(num("--sky-horizon", height * 0.6) / P);
  const ft = H - Math.round(num("--sky-fade", 40) / P);
  const gt = ft - Math.round(num("--sky-ghat", 48) / P);
  const box = host.getBoundingClientRect();
  const text = host.querySelector(".px-sky-text")?.getBoundingClientRect();
  // each plinth placeholder becomes cells; its foot snaps to the nearest step edge so it stands on a tread
  const sh = Math.max(2, Math.floor((ft - gt) / STEPS));
  const plinths: Plinth[] = [];
  for (const el of host.querySelectorAll<HTMLElement>(".px-figs .blk")) {
    const b = el.getBoundingClientRect();
    if (!b.width) continue;
    const x = Math.round((b.left - box.left) / P);
    const w = Math.round((b.right - box.left) / P) - x;
    const h = Math.round(b.height / P);
    let foot = Math.round((b.bottom - box.top) / P);
    const k = Math.round((foot - gt) / sh);
    if (k >= 0 && k < STEPS) foot = gt + k * sh;
    const place = Number(el.closest("li")?.dataset.place) || 0;
    plinths.push({ x, y: foot - h, w, h, place });
  }
  return {
    W,
    H,
    P,
    hz,
    gt,
    ft,
    textW: text
      ? Math.round((text.right - box.left) / P)
      : Math.round(W * 0.45),
    textTop: text ? Math.floor((text.top - box.top) / P) : 0,
    textBottom: text
      ? Math.ceil((text.bottom - box.top) / P)
      : Math.round(hz * 0.6),
    arc: num("--sky-arc", 0.72),
    plinths,
    top: Math.ceil(num("--hdr", 72) / P) + 1,
  };
}

export function bootRiver(host: HTMLElement, src: string): River {
  const box = host.querySelector(".px-sky-box") ?? host;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const touch = window.matchMedia("(pointer: coarse)").matches;
  let paused = false;
  try {
    paused = localStorage.getItem(KEY) === "1";
  } catch {}
  let visible = true;
  let scrolling = false;
  let stopped = false;
  let canvas: HTMLCanvasElement | null = null;
  let send: ((m: ToRiver, move?: Transferable[]) => void) | null = null;
  let end = () => {};
  let geoKey = "";
  let turn = 0;
  let still = 0;
  /** the hour the scene last told or was given */
  let hour: number | null = null;

  const running = () => visible && !scrolling && !paused && !document.hidden;
  const tell = () => send?.({ type: "run", run: running() });

  /** the run turned the day: follow it, or catch up once back on screen */
  const follow = () => {
    const u = skyHour();
    if (!visible || !send || u === null || u === hour) return;
    hour = u;
    send({ type: "hour", u });
  };

  function hear(m: FromRiver) {
    if (stopped) return;
    if (m.type === "hour") {
      hour = m.u;
      noteHour(m.u);
      return;
    }
    if (m.type === "dark") {
      // the slow colour change plays only while the sky turns, so it never slows the header's own hover
      if (!m.instant) {
        host.dataset.turning = "";
        window.clearTimeout(turn);
        turn = window.setTimeout(() => delete host.dataset.turning, 1300);
      }
      if (m.dark) host.dataset.dark = "1";
      else delete host.dataset.dark;
    } else if (m.type === "drawn") {
      const cv = canvas;
      // a worker's frame reaches the screen a moment after its message: keep the placeholder until it surely has
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (stopped || cv !== canvas || !cv) return;
          cv.style.width = `${m.width}px`;
          cv.style.height = `${m.height}px`;
          host.dataset.drawn = "";
        }),
      );
    } else onPage();
  }

  function fresh(geo: Geo) {
    canvas?.remove();
    const cv = document.createElement("canvas");
    cv.className = "px-sky-cv";
    cv.setAttribute("aria-hidden", "true");
    cv.style.width = `${geo.W * geo.P}px`;
    cv.style.height = `${geo.H * geo.P}px`;
    box.append(cv);
    canvas = cv;
    return cv;
  }
  function init(geo: Geo, cv: OffscreenCanvas | HTMLCanvasElement): ToRiver {
    return {
      type: "init",
      canvas: cv,
      geo,
      run: running(),
      still: motion.matches,
      touch,
      pinned: pinnedMoment(),
      dark: host.dataset.dark === "1",
    };
  }

  /** no worker, or no canvas in one: the same engine as a script on the page */
  function onPage() {
    end();
    send = null;
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => {
      const make = (
        window as unknown as {
          __riverEngine?: (post: (m: FromRiver) => void) => Engine;
        }
      ).__riverEngine;
      const geo = measure(host);
      if (stopped || !make || !geo) return;
      const engine = make(hear);
      end = engine.stop;
      send = engine.receive;
      send(init(geo, fresh(geo)));
    };
    document.head.append(script);
    end = () => script.remove();
  }

  function begin(geo: Geo) {
    const cv = fresh(geo);
    if (typeof Worker === "undefined" || !cv.transferControlToOffscreen) {
      onPage();
      return;
    }
    const worker = new Worker(src);
    let heard = false;
    worker.onmessage = (e: MessageEvent<FromRiver>) => {
      heard = true;
      hear(e.data);
    };
    worker.onerror = () => {
      // it never started (blocked or missing): draw on the page. A later error leaves the last frame up.
      if (!heard && !stopped) onPage();
    };
    end = () => worker.terminate();
    send = (m, move) => worker.postMessage(m, move ?? []);
    const off = cv.transferControlToOffscreen();
    send(init(geo, off), [off]);
  }

  /** start, or follow a change of size or of how the text wraps */
  function look() {
    if (stopped) return;
    const geo = measure(host);
    if (!geo) return;
    const key = JSON.stringify(geo);
    if (key === geoKey) return;
    const started = geoKey !== "";
    geoKey = key;
    if (!started) begin(geo);
    else send?.({ type: "geo", geo });
  }

  const sizes = new ResizeObserver(look);
  sizes.observe(host);
  const text = host.querySelector(".px-sky-text");
  if (text) sizes.observe(text);
  const sight = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    // before the first frame the shared hour is another page's
    if (hour !== null) follow();
    tell();
  });
  sight.observe(host);
  const onMotion = () => {
    send?.({ type: "still", still: motion.matches });
    tell();
  };
  // on touch screens the scene holds still under a moving finger, so scrolling has the device to itself
  const onScroll = () => {
    if (!scrolling) {
      scrolling = true;
      tell();
    }
    window.clearTimeout(still);
    still = window.setTimeout(() => {
      scrolling = false;
      tell();
    }, 160);
  };
  const unfollow = onHourMoved(follow);
  document.addEventListener("visibilitychange", tell);
  motion.addEventListener("change", onMotion);
  if (touch) window.addEventListener("scroll", onScroll, { passive: true });
  look();

  return {
    get paused() {
      return paused;
    },
    setPaused(to) {
      paused = to;
      try {
        localStorage.setItem(KEY, to ? "1" : "0");
      } catch {}
      tell();
    },
    stop() {
      stopped = true;
      end();
      sizes.disconnect();
      sight.disconnect();
      unfollow();
      document.removeEventListener("visibilitychange", tell);
      motion.removeEventListener("change", onMotion);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(turn);
      window.clearTimeout(still);
      delete host.dataset.turning;
      delete host.dataset.drawn;
      canvas?.remove();
    },
  };
}

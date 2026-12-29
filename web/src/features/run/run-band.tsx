"use client";

import { type Ref, useCallback, useEffect, useRef, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { track } from "@/lib/track";
import type { Run, RunState } from "./run-game";
import "./run.css";

const BEST = "tiu:run-best";
const readBest = () => {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
};

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** What a run is made of: commits picked up, and the best run with a bar towards it. The same line during a run, where the
 * numbers are written through refs, and in its result. */
function Tally({
  bits,
  best,
  out,
  square,
  week,
}: {
  bits: number;
  best: number;
  out?: Ref<HTMLElement>;
  square?: Ref<SVGSVGElement>;
  /** during a run: the week that fills up to the zoomies */
  week?: Ref<HTMLSpanElement>;
}) {
  return (
    <p className="row">
      <span>
        <svg
          viewBox="0 0 5 5"
          width={15}
          height={15}
          shapeRendering="crispEdges"
          aria-hidden
          ref={square}
        >
          <path fill="#35b558" d="M0 0h5v5h-5z" />
          <path fill="#8df0a4" d="M0 0h4v1h-3v3h-1z" />
          <path fill="#1c7a38" d="M4 0h1v5h-5v-1h4z" />
        </svg>
        <b ref={out}>{bits}</b>
        <span className="px-sr"> commits</span>
      </span>
      {week && (
        <span className="week" ref={week} aria-hidden>
          {DAYS.map((d) => (
            <i key={d} />
          ))}
        </span>
      )}
      {/* shown while a fish is held (data-spare) */}
      <span className="spare">
        <svg
          viewBox="0 0 14 7"
          width={28}
          height={14}
          shapeRendering="crispEdges"
          aria-hidden
        >
          <path
            fill="#5f7ea6"
            d="M5 0h4v1h2v1h2v-1h1v5h-1v-1h-2v-1h1v-1h-1v-1h-2v-1h-4v1h-2v-1h2z"
          />
          <path fill="#a9c1dc" d="M5 1h4v1h2v2h-2v-1h-5v1h-1v1h-2v-2h1v-1h3z" />
          <path fill="#f3f7fc" d="M4 3h5v1h2v1h-2v1h-6v-1h-1v-1h2z" />
          <path fill="#1d2433" d="M1 3h1v1h-1z" />
        </svg>
        Spare life
      </span>
      {best > 0 && (
        <span className="best">
          <PixelSprite name="trophy" size={18} />
          <span className="was">
            Best <b>{best}</b>
          </span>
          <span className="new">New best</span>
          <i aria-hidden />
        </span>
      )}
    </p>
  );
}

/** fills the first `n` squares */
function showWeek(el: HTMLElement | null, n: number, zoom: boolean) {
  if (!el) return;
  el.toggleAttribute("data-zoom", zoom);
  [...el.children].forEach((c, i) => {
    c.toggleAttribute("data-on", i < n);
  });
}

/**
 * How the board ends: the hero's river again, with the activity card's cat asleep on the ghat and a small runner to play
 * (DESIGN.md, "The run"). The words are server-rendered; the game (run-game.ts) loads when the band is near the screen.
 * The keyboard only reaches the game while it has focus, so Space still scrolls the page everywhere else.
 */
export function RunBand() {
  const host = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const dayOut = useRef<HTMLElement>(null);
  const bitsOut = useRef<HTMLElement>(null);
  const score = useRef<HTMLDivElement>(null);
  const square = useRef<SVGSVGElement>(null);
  const week = useRef<HTMLSpanElement>(null);
  const target = useRef(0);
  const run = useRef<Run | null>(null);
  const wanted = useRef(false);
  /** fetches the game, unless it is here or on its way */
  const load = useRef(() => {});
  const state = useRef<RunState>("idle");
  const swipe = useRef<number | null>(null);
  const [view, setView] = useState<RunState>("idle");
  const [end, setEnd] = useState({ day: 0, bits: 0, best: 0, record: false });
  const [best, setBest] = useState(0);
  const [sound, setSound] = useState(false);

  const go = useCallback((s: RunState) => {
    state.current = s;
    setView(s);
  }, []);

  const begin = useCallback(() => {
    if (!run.current) {
      wanted.current = true; // still loading: start as soon as it is here
      load.current(); // it may have failed on a bad line
      return;
    }
    if (dayOut.current) dayOut.current.textContent = "1";
    if (bitsOut.current) bitsOut.current.textContent = "0";
    target.current = readBest();
    score.current?.style.setProperty("--p", "0");
    score.current?.removeAttribute("data-record");
    score.current?.removeAttribute("data-spare");
    showWeek(week.current, 0, false);
    go("play");
    run.current.start(Math.floor(Math.random() * 1e9));
    stage.current?.focus({ preventScroll: true });
    host.current?.scrollIntoView({ block: "nearest" });
  }, [go]);

  const pause = useCallback(() => {
    if (state.current !== "play") return;
    run.current?.pause();
    go("pause");
  }, [go]);

  const resume = useCallback(() => {
    go("play");
    run.current?.resume();
    stage.current?.focus({ preventScroll: true });
  }, [go]);

  useEffect(() => {
    setBest(readBest());
    const el = host.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    let gone = false;
    let loading = false;
    const fetchRun = async () => {
      if (loading || run.current) return;
      loading = true;
      const game = await import("./run-game").catch(() => null);
      loading = false;
      if (gone || !game) return; // Play, or the band coming near again, asks once more
      near.disconnect();
      run.current = game.createRun(cv, el, {
        onCount({ day, bits, spare, week: filled, zoom }) {
          showWeek(week.current, filled, zoom);
          if (dayOut.current) dayOut.current.textContent = String(day);
          const out = bitsOut.current;
          if (out && out.textContent !== String(bits)) {
            out.textContent = String(bits);
            // the square hops as one is picked up
            for (const a of square.current?.getAnimations() ?? []) a.cancel();
            if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
              square.current?.animate(
                { translate: ["0 0", "0 -6px", "0 -3px", "0 0"] },
                { duration: 200, easing: "steps(4)" },
              );
          }
          const el = score.current;
          el?.toggleAttribute("data-spare", spare);
          if (el && target.current) {
            el.style.setProperty(
              "--p",
              String(Math.min(1, day / target.current)),
            );
            el.toggleAttribute("data-record", day > target.current);
          }
        },
        onOver(day, bits) {
          const before = readBest();
          const top = Math.max(before, day);
          const record = before > 0 && day > before;
          track("run finished", { day, commits: bits, record });
          try {
            localStorage.setItem(BEST, String(top));
          } catch {}
          setBest(top);
          setEnd({ day, bits, best: top, record });
          go("over");
        },
      });
      if (wanted.current) begin();
    };
    load.current = fetchRun;
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) void fetchRun();
      },
      { rootMargin: "700px" },
    );
    near.observe(el);
    // scrolled away or switched tab in the middle of a run
    const away = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio < 0.5) pause();
      },
      { threshold: [0, 0.5] },
    );
    away.observe(el);
    const hidden = () => document.hidden && pause();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      gone = true;
      near.disconnect();
      away.disconnect();
      document.removeEventListener("visibilitychange", hidden);
      run.current?.destroy();
      run.current = null;
    };
  }, [begin, go, pause]);

  // after a crash the button takes focus, a beat later so a last-moment jump doesn't restart the run
  useEffect(() => {
    if (view !== "over" && view !== "pause") return;
    const t = setTimeout(
      () => again.current?.focus({ preventScroll: true }),
      view === "over" ? 450 : 0,
    );
    return () => clearTimeout(t);
  }, [view]);

  const onKey = (e: React.KeyboardEvent, down: boolean) => {
    if (state.current !== "play") return;
    // the sound and pause buttons keep their own Space and Enter
    if (e.target instanceof HTMLButtonElement) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " || e.key === "ArrowUp" || e.key === "w") {
      run.current?.jump(down);
      e.preventDefault();
    } else if (e.key === "ArrowDown" || e.key === "s") {
      run.current?.duck(down);
      e.preventDefault();
    } else if (down && (e.key === "Escape" || e.key === "p")) pause();
  };
  const release = () => {
    swipe.current = null;
    run.current?.jump(false);
    run.current?.duck(false);
  };

  return (
    <section
      ref={host}
      className="px-run"
      data-state={view}
      aria-labelledby="run-title"
    >
      <canvas ref={canvas} className="px-run-cv" aria-hidden />
      {/* biome-ignore lint/a11y/useSemanticElements: a play area, not a set of form fields */}
      <div
        ref={stage}
        className="px-run-stage"
        role="group"
        aria-label="Runner game. Space to jump, down arrow to duck, Escape to pause."
        tabIndex={-1}
        onKeyDown={(e) => onKey(e, true)}
        onKeyUp={(e) => onKey(e, false)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) pause();
        }}
        onPointerDown={(e) => {
          if (state.current !== "play" || e.button !== 0) return;
          if ((e.target as Element).closest("button")) return;
          swipe.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
          run.current?.jump(true);
        }}
        onPointerMove={(e) => {
          if (swipe.current === null) return;
          if (e.clientY - swipe.current > 22) {
            run.current?.jump(false);
            run.current?.duck(true);
          }
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <p className="px-sr" aria-live="polite">
          {view === "over" &&
            `Run over on day ${end.day}, with ${end.bits} ${end.bits === 1 ? "commit" : "commits"}. ${end.record ? "A new best" : `Your best is day ${end.best}`}.`}
        </p>
        <div className="px-wrap px-run-in">
          <div className="px-run-text" data-run-edge hidden={view === "play"}>
            {view === "over" ? (
              <>
                <h2 id="run-title">
                  Day <span className="n">{end.day}</span>.
                </h2>
                <div
                  className="px-run-score"
                  data-record={end.record || undefined}
                  style={
                    { "--p": end.day / (end.best || 1) } as React.CSSProperties
                  }
                >
                  <Tally
                    bits={end.bits}
                    best={end.record || end.best > end.day ? end.best : 0}
                  />
                </div>
              </>
            ) : view === "pause" ? (
              <>
                <h2 id="run-title">Paused.</h2>
                <p>The cat will wait.</p>
              </>
            ) : (
              <>
                <h2 id="run-title">Keep the streak.</h2>
                <p>
                  Every commit adds a day. Fill the week and the cat gets the
                  zoomies. Bounces fill it fastest.
                </p>
              </>
            )}
            <div className="px-run-act">
              <button
                ref={again}
                type="button"
                className="px-run-btn"
                onClick={view === "pause" ? resume : begin}
              >
                <PixelSprite name="play" size={18} />
                {view === "over"
                  ? "Run again"
                  : view === "pause"
                    ? "Keep running"
                    : "Play"}
              </button>
              <span className="px-run-how">
                <span className="keys">
                  <kbd>Space</kbd> to jump,{" "}
                  <kbd>
                    <svg
                      viewBox="0 0 7 6"
                      width={14}
                      height={12}
                      fill="currentColor"
                      shapeRendering="crispEdges"
                      role="img"
                      aria-label="Down arrow"
                    >
                      <path d="M3 0h1v6h-1zM0 2h1v1h-1zM6 2h1v1h-1zM1 3h1v1h-1zM5 3h1v1h-1zM2 4h1v1h-1zM4 4h1v1h-1z" />
                    </svg>
                  </kbd>{" "}
                  to duck
                </span>
                <span className="touch">Tap to jump, swipe down to duck</span>
              </span>
            </div>
          </div>
          <div className="px-run-hud" data-run-edge hidden={view !== "play"}>
            <div className="px-run-score" ref={score}>
              {/* the same size and place as the result's title, so the day stays put when a run ends */}
              <p className="day">
                Day <b ref={dayOut}>1</b>
              </p>
              <Tally
                bits={0}
                best={best}
                out={bitsOut}
                square={square}
                week={week}
              />
            </div>
            <div>
              <button
                type="button"
                className="px-run-tool"
                aria-pressed={sound}
                onClick={() => {
                  run.current?.setSound(!sound);
                  setSound(!sound);
                  stage.current?.focus({ preventScroll: true });
                }}
              >
                Sound {sound ? "on" : "off"}
              </button>
              <button type="button" className="px-run-tool" onClick={pause}>
                Pause
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

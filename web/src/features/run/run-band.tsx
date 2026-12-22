"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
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
  const run = useRef<Run | null>(null);
  const wanted = useRef(false);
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
      return;
    }
    if (dayOut.current) dayOut.current.textContent = "1";
    if (bitsOut.current) bitsOut.current.textContent = "0";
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
    const near = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        const { createRun } = await import("./run-game");
        if (gone) return;
        run.current = createRun(cv, el, {
          onCount(day, bits) {
            if (dayOut.current) dayOut.current.textContent = String(day);
            if (bitsOut.current) bitsOut.current.textContent = String(bits);
          },
          onOver(day, bits) {
            const before = readBest();
            const top = Math.max(before, day);
            try {
              localStorage.setItem(BEST, String(top));
            } catch {}
            setBest(top);
            setEnd({
              day,
              bits,
              best: top,
              record: before > 0 && day > before,
            });
            go("over");
          },
        });
        if (wanted.current) begin();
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
            `Run over on day ${end.day}, with ${end.bits} commits.`}
        </p>
        <div className="px-wrap px-run-in">
          <div className="px-run-text" data-run-edge hidden={view === "play"}>
            {view === "over" ? (
              <>
                <h2 id="run-title">
                  Day <span className="n">{end.day}</span>.
                </h2>
                <p>
                  {end.record
                    ? "Your longest streak yet"
                    : "The streak ends here"}
                  , with <b className="n">{end.bits}</b>{" "}
                  {end.bits === 1 ? "commit" : "commits"}.
                  {end.best > end.day && (
                    <>
                      {" "}
                      Your best is day <b className="n">{end.best}</b>.
                    </>
                  )}
                </p>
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
                  Wake the cat and run the riverside. Jump the taxis, duck the
                  crows, collect a commit a day.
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
                <svg
                  viewBox="0 0 4 7"
                  width={8}
                  height={14}
                  fill="currentColor"
                  shapeRendering="crispEdges"
                  aria-hidden
                >
                  <path d="M0 0h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1z" />
                </svg>
                {view === "over"
                  ? "Run again"
                  : view === "pause"
                    ? "Keep running"
                    : "Play"}
              </button>
              <span className="px-run-how">
                <span className="keys">
                  <kbd>Space</kbd> to jump, <kbd>↓</kbd> to duck
                </span>
                <span className="touch">Tap to jump, swipe down to duck</span>
              </span>
            </div>
          </div>
          <div className="px-run-hud" hidden={view !== "play"}>
            <p>
              <span>
                Day <b ref={dayOut}>1</b>
              </span>
              <span>
                Commits <b ref={bitsOut}>0</b>
              </span>
              {best > 0 && (
                <span>
                  Best <b>{best}</b>
                </span>
              )}
            </p>
            <div>
              <button
                type="button"
                className={cn("px-run-tool", sound && "on")}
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

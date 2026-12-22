"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { useMe } from "@/hooks/use-me";
import { brickOf, layWall, WALLS } from "./wall";

function onResize(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}
const sizeNow = () =>
  WALLS.findIndex((s) => window.matchMedia(`(min-width: ${s.min}px)`).matches);

/** Lays the wall the first time it is seen, and sets your brick in it once you've said which student you are. */
export function WallView({ n, children }: { n: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const me = useMe();
  const at = useSyncExternalStore(onResize, sizeNow, () => -1);
  const size = WALLS[at];
  const mine = useMemo(
    () => (me && size ? brickOf(size, n, me) : null),
    [me, size, n],
  );

  useEffect(() => {
    const el = box.current;
    const wall = el?.parentElement;
    if (!el || !wall) return;
    const img = el.querySelector("img");
    // already on screen (a short page): leave it standing rather than knock it down
    let laid =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      el.getBoundingClientRect().top < window.innerHeight;
    if (!laid) el.dataset.wait = "";
    const lay = () => {
      const s = WALLS[sizeNow()];
      el.style.setProperty("--courses", String(layWall(s, n).h / (s.bh + 1)));
      delete el.dataset.wait;
      el.dataset.lay = "";
    };
    // watches the frame, not the wall itself: a fully clipped box never counts as seen
    const sight = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || laid) return;
        laid = true;
        if (!img || img.complete) lay();
        else {
          img.addEventListener("load", lay, { once: true });
          img.addEventListener("error", lay, { once: true });
          // a lazy image in a clipped box never counts as near the screen, so ask for it
          img.loading = "eager";
        }
      },
      { rootMargin: "0px 0px -80px" },
    );
    sight.observe(wall);
    return () => {
      sight.disconnect();
      img?.removeEventListener("load", lay);
      img?.removeEventListener("error", lay);
      delete el.dataset.wait;
    };
  }, [n]);

  return (
    <div className="px-wall" aria-hidden>
      <div ref={box} className="px-wall-in">
        {children}
        {mine && size && (
          <span
            className="px-wall-you"
            style={
              {
                "--cell": `${size.px}px`,
                left: mine.x * size.px,
                top: mine.y * size.px,
                width: size.bl * size.px,
                height: size.bh * size.px,
              } as CSSProperties
            }
          />
        )}
      </div>
    </div>
  );
}

/** the end of the wall's caption, for someone who has picked their profile */
export function YourBrickLine() {
  return useMe() ? <> Yours is blue.</> : null;
}

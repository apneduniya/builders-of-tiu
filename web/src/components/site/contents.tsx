"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

type Entry = readonly [id: string, label: string];

/** A section is the one being read once its heading is this close to the top of the window. */
const LINE = 120;

/** The reader moving the page by hand. A click's own pointerdown comes before it, so picking an entry still holds. */
const LET_GO = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/** The last section whose heading has passed the line; at the foot of the page, the last one. */
function reading(entries: readonly Entry[]) {
  const root = document.documentElement;
  if (
    window.scrollY > 0 &&
    window.scrollY + window.innerHeight >= root.scrollHeight - 2
  )
    return entries.length - 1;
  let at = 0;
  entries.forEach(([id], i) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top;
    if (top !== undefined && top <= LINE) at = i;
  });
  return at;
}

/**
 * A long page's contents: a rail left of the article whose marker follows the reader, and on narrow screens one row
 * above the article that opens in place, or with `chips` (a few short names) all of them at once. Entries are in
 * page order.
 */
export function Contents({
  entries,
  label = "On this page",
  chips,
}: {
  entries: readonly Entry[];
  label?: string;
  chips?: boolean;
}) {
  const [at, setAt] = useState(0);
  // a section near the foot of the page can't reach the top, so the one just picked keeps the marker until they scroll
  const picked = useRef<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setAt(picked.current ?? reading(entries));
      });
    };
    const letGo = () => {
      picked.current = null;
    };
    // back or forward to another entry: that jump is not the pick any more
    const moved = () => {
      const i = picked.current;
      if (i !== null && window.location.hash !== `#${entries[i]?.[0]}`) {
        letGo();
        look();
      }
    };
    look();
    window.addEventListener("hashchange", moved);
    for (const type of LET_GO)
      window.addEventListener(type, letGo, { passive: true });
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", moved);
      for (const type of LET_GO) window.removeEventListener(type, letGo);
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [entries]);

  const links = (className?: string) =>
    entries.map(([id, label], i) => (
      <a
        key={id}
        href={`#${id}`}
        className={className}
        aria-current={i === at ? "location" : undefined}
        onClick={(e) => {
          // opened in a new tab: this one stays where it is
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          // close the phone's list before the jump, so the browser measures the page as it will be
          const list = e.currentTarget.closest("details");
          if (list) list.open = false;
          picked.current = i;
          setAt(i);
        }}
      >
        {label}
      </a>
    ));
  return (
    <>
      <nav
        aria-label={label}
        className="px-toc"
        style={{ "--at": at } as CSSProperties}
      >
        {links()}
      </nav>
      {chips ? (
        <nav aria-label={label} className="px-tocc">
          {links("px-chip")}
        </nav>
      ) : (
        <nav aria-label={label} className="px-tocm px-faq">
          <details>
            <summary>
              {label}
              <i aria-hidden />
            </summary>
            <div>{links()}</div>
          </details>
        </nav>
      )}
    </>
  );
}

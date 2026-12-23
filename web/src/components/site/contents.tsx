"use client";

import { type CSSProperties, useEffect, useState } from "react";

type Entry = readonly [id: string, label: string];

/** A section is the one being read once its heading is this close to the top of the window. */
const LINE = 120;

/** The last section whose heading has passed the line; at the foot of the page, the last one. */
function reading(entries: readonly Entry[]) {
  const root = document.documentElement;
  if (window.scrollY + window.innerHeight >= root.scrollHeight - 2)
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
 * above the article that opens in place. Entries are in page order.
 */
export function Contents({ entries }: { entries: readonly Entry[] }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setAt(reading(entries));
      });
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [entries]);

  const links = entries.map(([id, label], i) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={i === at ? "location" : undefined}
      onClick={(e) => {
        // close the phone's list before the jump, so the browser measures the page as it will be
        const list = e.currentTarget.closest("details");
        if (list) list.open = false;
      }}
    >
      {label}
    </a>
  ));
  return (
    <>
      <nav
        aria-label="On this page"
        className="px-toc"
        style={{ "--at": at } as CSSProperties}
      >
        {links}
      </nav>
      <nav aria-label="On this page" className="px-tocm px-faq">
        <details>
          <summary>
            On this page
            <i aria-hidden />
          </summary>
          <div>{links}</div>
        </details>
      </nav>
    </>
  );
}

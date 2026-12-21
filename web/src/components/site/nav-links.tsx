"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Board", null],
  ["/activity", "Activity", null],
  ["/method", "How ranking works", "How it works"],
] as const;
// the three boards are one place in the header
const BOARDS = new Set(["/", "/leetcode", "/graduates"]);

/** Marks the page you're on. The static export serves paths with a trailing slash, so compare without it. */
export function NavLinks() {
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";
  return LINKS.map(([href, label, short]) => {
    const here = href === "/" ? BOARDS.has(path) : path === href;
    return (
      <Link
        key={href}
        href={href}
        className={short ? "l keep" : "l"}
        aria-current={here ? "page" : undefined}
      >
        {short ? (
          <>
            <span className="lg">{label}</span>
            <span className="sm">{short}</span>
          </>
        ) : (
          label
        )}
      </Link>
    );
  });
}

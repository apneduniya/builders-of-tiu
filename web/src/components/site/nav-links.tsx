"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Board"],
  ["/activity", "Activity"],
  ["/method", "How ranking works"],
] as const;
// the three boards are one place in the header
const BOARDS = new Set(["/", "/leetcode"]);

/** Marks the page you're on. The static export serves paths with a trailing slash, so compare without it. */
export function NavLinks() {
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";
  return LINKS.map(([href, label]) => {
    const here = href === "/" ? BOARDS.has(path) : path === href;
    return (
      <Link
        key={href}
        href={href}
        className="l"
        aria-current={here ? "page" : undefined}
      >
        {label}
      </Link>
    );
  });
}

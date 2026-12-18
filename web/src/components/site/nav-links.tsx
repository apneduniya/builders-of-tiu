"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "board"],
  ["/leetcode", "leetcode"],
  ["/graduates", "graduates"],
  ["/method", "how ranking works"],
] as const;

/** Marks the page you're on. The static export serves paths with a trailing slash, so compare without it. */
export function NavLinks() {
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";
  return LINKS.map(([href, label]) => (
    <Link
      key={href}
      href={href}
      className="l"
      aria-current={path === href ? "page" : undefined}
    >
      {label}
    </Link>
  ));
}

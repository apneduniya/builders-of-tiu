"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Marks the section you're in. The static export serves paths with a trailing slash, so compare without it. */
export function NavLinks() {
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";
  const onBoard = path === "/" || path === "/leetcode" || path === "/graduates";
  const onMethod = path === "/method";
  const item = (on: boolean) =>
    cn(
      "transition-colors hover:text-foreground",
      on && "font-medium text-foreground",
    );
  return (
    <nav
      aria-label="Main"
      className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
    >
      <Link
        href="/"
        className={item(onBoard)}
        aria-current={onBoard ? "page" : undefined}
      >
        Board
      </Link>
      <Link
        href="/method"
        className={item(onMethod)}
        aria-current={onMethod ? "page" : undefined}
      >
        How ranking works
      </Link>
    </nav>
  );
}

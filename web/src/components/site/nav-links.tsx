"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCountFeedNews, useFeedNews } from "@/hooks/use-feed-news";

const LINKS = [
  ["/", "Board"],
  ["/activity", "Activity"],
  ["/projects", "Projects"],
  ["/hackathons", "Hackathons"],
  ["/method", "How ranking works"],
] as const;
// the three boards are one place in the header
const BOARDS = new Set(["/", "/leetcode"]);
/** A project's own page stands under its maker's address, but belongs to Projects. */
const PROJECT = /^\/u\/[^/]+\/p\//;
/** A single hackathon's page stands under /hackathons/, and belongs to Hackathons. */
const HACKATHON = /^\/hackathons\//;

/** A page that stands under another address, but belongs to this link. */
export const belongsTo = (href: string, path: string) =>
  (href === "/projects" && PROJECT.test(path)) ||
  (href === "/hackathons" && HACKATHON.test(path));

/** Marks the page you're on. The static export serves paths with a trailing slash, so compare without it. */
export function NavLinks() {
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";
  useCountFeedNews();
  const news = useFeedNews();
  return LINKS.map(([href, label]) => {
    const here =
      href === "/" ? BOARDS.has(path) : path === href || belongsTo(href, path);
    return (
      <Link
        key={href}
        href={href}
        className="l"
        aria-current={here ? "page" : undefined}
      >
        {label}
        {href === "/activity" && !here && news > 0 && (
          <span className="px-news">
            {news}
            <span className="px-sr"> new</span>
          </span>
        )}
      </Link>
    );
  });
}

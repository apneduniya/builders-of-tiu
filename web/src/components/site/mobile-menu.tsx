"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { CONNECT } from "@/features/claim/connect";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useFeedNews } from "@/hooks/use-feed-news";
import { useSessionId } from "@/hooks/use-session";
import { CLAIMS } from "@/lib/claims";
import { REPO } from "@/lib/stars";
import { type RowIcon, SpriteIcon } from "./sprite";
import { Star } from "./star-link";
import "./mobile-menu.css";

type Item = {
  href: Route;
  label: string;
  mark: { brand: RowIcon } | { pixel: SpriteName };
};
const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Boards",
    items: [
      { href: "/", label: "GitHub", mark: { brand: "github" } },
      { href: "/leetcode", label: "LeetCode", mark: { brand: "leetcode" } },
    ],
  },
  {
    title: "More",
    items: [
      { href: "/activity", label: "Activity", mark: { pixel: "zap" } },
      { href: "/projects", label: "Projects", mark: { pixel: "folder" } },
      { href: "/hackathons", label: "Hackathons", mark: { pixel: "calendar" } },
      { href: "/method", label: "How ranking works", mark: { pixel: "book" } },
    ],
  },
];

/**
 * The phone menu: under 640px the header keeps the logo, search and profile, and every page link lives here.
 * A list under the header, not a drawer: seven links don't need a second screen.
 */
export function MobileMenu({ stars }: { stars: string | null }) {
  const { open, setOpen, button, panel, panelId } =
    useDisclosure<HTMLDivElement>();
  const me = useSessionId();
  const news = useFeedNews();
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";

  return (
    <>
      <button
        ref={button}
        type="button"
        className="px-mm-btn"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={
          open ? "Close menu" : news ? `Menu, ${news} new in Activity` : "Menu"
        }
        data-news={(!open && news > 0) || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <PixelSprite name={open ? "close" : "menu"} size={18} />
      </button>
      <div
        ref={panel}
        id={panelId}
        className="px-mm"
        data-open={open || undefined}
        hidden={!open}
      >
        {GROUPS.map((g) => (
          <div key={g.title} className="px-mm-g">
            <p className="px-mm-t">{g.title}</p>
            {g.items.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                className="px-mm-a"
                aria-current={
                  path === it.href ||
                  (it.href === "/hackathons" && path.startsWith("/hackathons/"))
                    ? "page"
                    : undefined
                }
                onClick={() => setOpen(false)}
              >
                <span className="px-mm-mk" aria-hidden>
                  {"brand" in it.mark ? (
                    <SpriteIcon name={it.mark.brand} size={18} />
                  ) : (
                    <PixelSprite name={it.mark.pixel} size={18} />
                  )}
                </span>
                {it.label}
                {it.href === "/activity" && path !== it.href && news > 0 && (
                  <span className="px-news">{news} new</span>
                )}
              </Link>
            ))}
          </div>
        ))}
        <div className="px-mm-g">
          <p className="px-mm-t">Open source</p>
          <a href={REPO} target="_blank" rel="noopener" className="px-mm-a">
            <span className="px-mm-mk" aria-hidden>
              <Star size={18} />
            </span>
            Star on GitHub
            {stars && (
              <span className="px-mm-n">
                {stars}
                <span className="px-sr"> stars</span>
              </span>
            )}
          </a>
        </div>
        {CLAIMS && !me && (
          <div className="px-mm-g">
            <p className="px-mm-t">You</p>
            <a href={CONNECT} className="px-mm-a">
              <span className="px-mm-mk" aria-hidden>
                <SpriteIcon name="github" size={18} />
              </span>
              Connect GitHub
            </a>
          </div>
        )}
      </div>
    </>
  );
}

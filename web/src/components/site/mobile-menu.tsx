"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { CONNECT } from "@/features/claim/connect";
import { useSessionId } from "@/hooks/use-session";
import { CLAIMS } from "@/lib/claims";
import { type RowIcon, SpriteIcon } from "./sprite";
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
      { href: "/method", label: "How ranking works", mark: { pixel: "book" } },
    ],
  },
];

/**
 * The phone menu: under 640px the header keeps the logo, search and profile, and every page link lives here.
 * A list under the header, not a drawer: five links don't need a second screen.
 */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const me = useSessionId();
  const path = (usePathname() ?? "/").replace(/\/$/, "") || "/";

  // close on navigation
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the path changes
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t))
        setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="px-chip acct px-mm-btn"
        aria-expanded={open}
        aria-controls={id}
        aria-label={open ? "Close menu" : "Menu"}
        onClick={() => setOpen((o) => !o)}
      >
        <PixelSprite name={open ? "close" : "menu"} size={18} />
      </button>
      <div
        ref={panel}
        id={id}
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
                aria-current={path === it.href ? "page" : undefined}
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
              </Link>
            ))}
          </div>
        ))}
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

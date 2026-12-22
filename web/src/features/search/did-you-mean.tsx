"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { BASE } from "@/lib/base";
import type { SearchEntry } from "@/lib/types";
import { loadIndex } from "./search-index";
import { suggest, wantedFrom } from "./suggest";

/** On the 404: the students a mistyped or old profile link most likely meant. Nothing when nobody is close. */
export function DidYouMean() {
  // "looking" holds one row's height, so the buttons below don't jump when the answer arrives
  const [found, setFound] = useState<SearchEntry[] | "looking">([]);
  useEffect(() => {
    const wanted = wantedFrom(location.pathname.slice(BASE.length));
    if (!wanted) return;
    let live = true;
    setFound("looking");
    loadIndex().then(
      (all) => live && setFound(suggest(wanted, all)),
      () => live && setFound([]),
    );
    return () => {
      live = false;
    };
  }, []);
  const people = found === "looking" ? [] : found;
  return (
    <div
      className="px-dym"
      aria-live="polite"
      data-looking={found === "looking" || undefined}
    >
      {people.length > 0 && (
        <>
          <h2>Did you mean</h2>
          <ul>
            {people.map((p) => (
              <li key={p.id}>
                <Link href={`/u/${p.id}`}>
                  <Avatar id={p.id} name={p.name} has={p.avatar} size={40} />
                  <span>
                    <b>{p.name}</b>
                    <small>
                      {[
                        `@${p.github ?? p.leetcode}`,
                        p.gh != null
                          ? `#${p.gh} on GitHub`
                          : p.lc != null && `#${p.lc} on LeetCode`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <PixelSprite name="chevron" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

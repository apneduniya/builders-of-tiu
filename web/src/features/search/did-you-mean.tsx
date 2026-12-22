"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { BASE } from "@/lib/base";
import { searchQuery } from "@/lib/query";
import { suggest, wantedFrom } from "./suggest";

/** On the 404: the students a mistyped or old profile link most likely meant. Nothing when nobody is close. */
export function DidYouMean() {
  const [wanted, setWanted] = useState<string | null>(null);
  useEffect(
    () => setWanted(wantedFrom(location.pathname.slice(BASE.length)) || null),
    [],
  );
  const { data: all, isPending } = useQuery({
    ...searchQuery,
    enabled: !!wanted,
  });
  // "looking" holds one row's height, so the buttons below don't jump when the answer arrives
  const looking = !!wanted && isPending;
  const people = useMemo(
    () => (wanted && all ? suggest(wanted, all) : []),
    [wanted, all],
  );
  return (
    <div
      className="px-dym"
      aria-live="polite"
      data-looking={looking || undefined}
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

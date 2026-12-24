"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { useMe } from "@/hooks/use-me";
import { rowsQuery } from "@/lib/query";
import { openRank, type Rise } from "@/lib/rank-visit";
import type { BoardId } from "@/lib/types";

/**
 * "3 places up since your last visit", under the hero's update line, where a visitor is asked to connect. Only for the
 * person it is about, and only when it is good (lib/rank-visit.ts). It is the last line there, so arriving after the
 * rows load moves nothing.
 */
export function MovedUp({ board }: { board: BoardId }) {
  const me = useMe();
  const { data: rows } = useQuery({ ...rowsQuery(board), enabled: !!me });
  const row = me ? rows?.find((r) => r.id === me) : undefined;
  const id = row?.id;
  const rank = row?.rank;
  const [rise, setRise] = useState<Rise | null>(null);
  useEffect(() => {
    setRise(
      id && rank !== undefined ? openRank(board, id, rank, Date.now()) : null,
    );
  }, [board, id, rank]);
  if (!rise) return null;
  return (
    <p className="px-rise">
      <span className="px-news">
        <PixelSprite name="arrowUp" size={12} />
        {rise.places ?? `#${rise.rank}`}
      </span>
      <span>
        {rise.places === null ? (
          "You're on the board now."
        ) : (
          <>
            {rise.places === 1 ? "place" : "places"} up since your last visit.
            <span className="now"> You&apos;re #{rise.rank}.</span>
          </>
        )}
      </span>
    </p>
  );
}

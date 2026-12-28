"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useMe } from "@/hooks/use-me";
import { useNewPeople, useRows } from "@/hooks/use-people";
import { useSessionId } from "@/hooks/use-session";
import { type Place, placeWithNew } from "@/lib/new-people";
import { personQuery } from "@/lib/query";
import { usePage } from "@/lib/store";
import type { BoardId, Level } from "@/lib/types";

/** Your row among the first 50, which are HTML (board.tsx). */
function readRow(id: string): Place | null {
  const li = document.querySelector<HTMLElement>(
    `#board-list > li[data-id="${CSS.escape(id)}"]`,
  );
  if (!li) return null;
  const d = li.dataset;
  return {
    id,
    name: d.name ?? "",
    avatar: d.avatar === "1",
    rank: d.rank ? Number(d.rank) : null,
    level: d.level as Level,
    year: d.year || null,
    dept: d.dept || null,
  };
}

/** The same, read again when the page is drawn from a newer release; undefined until all of the page is here. */
function useRowOnPage(board: BoardId, me: string | null) {
  const version = usePage((s) => s.drawn?.version);
  const [read, setRead] = useState<{ of: string; row: Place | null }>();
  const of = `${board} ${me}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new version is new HTML
  useEffect(() => {
    if (!me) return;
    const look = () => setRead({ of, row: readRow(me) });
    // on a slow line React can be running before the rows have come
    if (document.readyState === "loading" && !readRow(me)) {
      document.addEventListener("DOMContentLoaded", look, { once: true });
      return () => document.removeEventListener("DOMContentLoaded", look);
    }
    look();
  }, [me, of, version]);
  return read?.of === of ? read.row : undefined;
}

/**
 * Your own place on a board, from the least that can tell: the row on the page, then every row if something else has fetched
 * them, then what the site lists about you, which the header asks for anyway (account.tsx). Only a "This is me" pick that
 * isn't on the page fetches everyone: who was picked stays on this device, so the server can't be asked about them.
 */
export function useMyPlace(board: BoardId): Place | null {
  const me = useMe();
  const signedIn = useSessionId() !== null;
  const news = useNewPeople();
  const row = useRowOnPage(board, me);
  const off = !!me && row === null;
  const listed = useQuery({
    ...personQuery(me ?? ""),
    enabled: off && signedIn,
  });
  const all = useRows(
    board,
    off &&
      (!signedIn ||
        listed.isError ||
        // a list from before it said which boards
        (!!listed.data && !listed.data.boards)),
  );
  if (!me || !news || row === undefined) return null;
  const here = board === "github" ? news : [];
  if (row) return placeWithNew(row, me, here);
  if (all.data) return all.data.find((r) => r.id === me) ?? null;
  const p = signedIn ? listed.data : undefined;
  if (p === undefined || (p && !p.boards)) return null;
  const rank = p?.boards?.[board];
  return placeWithNew(
    p && rank !== undefined
      ? { id: me, name: p.name, avatar: p.avatar, rank }
      : null,
    me,
    here,
  );
}

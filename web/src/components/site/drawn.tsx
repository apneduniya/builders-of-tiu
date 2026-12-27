"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { versionQuery } from "@/lib/query";
import { type Drawn, usePage } from "@/lib/store";
import { InPlace } from "./in-place";

/**
 * On every page that shows something from a release: says which one it was drawn from, so an open tab knows when it is out of
 * date (freshness.tsx), and lets the new numbers take their places when they come. On a person's own page, what it shows
 * counts and not the release: most releases change nothing there.
 */
export function PageDrawn({ version, id, stamp }: Drawn) {
  const client = useQueryClient();
  useEffect(() => {
    const drawn = { version, id, stamp };
    usePage.setState({ drawn });
    // just drawn, or kept because it is still the live one
    if (!id) client.setQueryData(versionQuery.queryKey, (v) => v || version);
    return () =>
      usePage.setState((s) => (s.drawn === drawn ? { drawn: null } : s));
  }, [client, version, id, stamp]);
  // the rows past the first 50 come on their own and look after themselves (features/board/board.tsx)
  return (
    <InPlace of={stamp ?? version} where="#board-list, .px-figs, .px-glance" />
  );
}

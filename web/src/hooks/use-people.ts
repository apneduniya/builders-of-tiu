"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { searchWithNew, withNew } from "@/lib/new-people";
import { newQuery, rowsQuery, searchQuery } from "@/lib/query";
import type { BoardId } from "@/lib/types";

/** People who joined since this build; undefined until we know. */
export const useNewPeople = () => useQuery(newQuery).data;

/** Every row of a board, the newest people included. */
export function useRows(board: BoardId, enabled: boolean) {
  const file = useQuery({ ...rowsQuery(board), enabled });
  const news = useNewPeople();
  const data = useMemo(
    () =>
      file.data &&
      news &&
      (board === "github" ? withNew(file.data, news) : file.data),
    [file.data, news, board],
  );
  return { ...file, data };
}

/** Everyone on the boards, for search. It doesn't wait for the newest people: they join the list when they are known. */
export function useSearchIndex(enabled = true) {
  const file = useQuery({ ...searchQuery, enabled });
  const news = useNewPeople();
  const data = useMemo(
    () => file.data && searchWithNew(file.data, news ?? []),
    [file.data, news],
  );
  return { ...file, data };
}

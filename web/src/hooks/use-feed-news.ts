"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { feedKeysQuery } from "@/lib/query";
import { SEEN, unseen } from "@/lib/seen";
import { usePage } from "@/lib/store";

/** Counts what is waiting on the feed, once per page load and again when another tab opens it. Mounted by the header. */
export function useCountFeedNews() {
  const { data: keys } = useQuery(feedKeysQuery);
  useEffect(() => {
    if (!keys) return;
    const count = () => usePage.setState({ feedNews: unseen(keys) });
    count();
    const other = (e: StorageEvent) => {
      if (e.key === null || e.key === SEEN) count();
    };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, [keys]);
}

/** How many events on /activity this browser hasn't been shown. */
export const useFeedNews = () => usePage((s) => s.feedNews);

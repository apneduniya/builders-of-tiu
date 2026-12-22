import { asset } from "@/lib/base";
import type { SearchEntry } from "@/lib/types";

let cache: Promise<SearchEntry[]> | null = null;
/** Everyone on the boards, fetched once, only when something needs it. A failed load can be tried again. */
export const loadIndex = () => {
  cache ??= fetch(asset("/search-index.json")).then((r) =>
    r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
  );
  cache.catch(() => {
    cache = null;
  });
  return cache;
};

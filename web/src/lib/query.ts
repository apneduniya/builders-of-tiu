import { QueryClient, queryOptions } from "@tanstack/react-query";
import { api, call, type Me } from "@/features/claim/client";
import { asset } from "./base";
import type { IndexPerson } from "./claim-index";
import type { FeedItem } from "./feed";
import type { NewPerson } from "./new-people";
import type { BoardId, Row, SearchEntry } from "./types";

// Every request the browser makes goes through here. Two kinds of data, two rules:
//
// 1. The release's lists (board rows, the feed, the search list). The page's HTML comes from the same release, so they
//    must agree with it, not merely be new: they never go stale by themselves. When a newer release is live,
//    components/site/freshness.tsx replaces the page and these together.
// 2. The owner's own data (/api/me). Shown from memory, then checked again on return to the tab.
//
// networkMode "always": being offline is an error to show straight away, not a spinner that waits for a network.
export const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: "always",
        refetchOnReconnect: true,
        retry: 1,
        staleTime: Number.POSITIVE_INFINITY,
        gcTime: Number.POSITIVE_INFINITY,
      },
      mutations: { networkMode: "always", retry: false },
    },
  });

async function file<T>(path: string): Promise<T> {
  const r = await fetch(asset(path));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json() as Promise<T>;
}

export const rowsQuery = (board: BoardId) =>
  queryOptions({
    queryKey: ["rows", board],
    queryFn: () => file<Row[]>(`/rows/${board}`),
  });

/** Everyone on the boards, for search, the 404's guesses and the names on the profile drawing. */
export const searchQuery = queryOptions({
  queryKey: ["search-index"],
  queryFn: () => file<SearchEntry[]>("/search-index.json"),
});

/** The feed's events by key, for the header's count of new ones (lib/seen.ts). */
export const feedKeysQuery = queryOptions({
  queryKey: ["feed-keys"],
  queryFn: () => file<string[]>("/feed-keys.json"),
});

/** Every update on /activity, for what comes after the first ones (features/activity/feed-more.tsx). */
export const feedQuery = queryOptions({
  queryKey: ["feed"],
  queryFn: () => file<FeedItem[]>("/feed.json"),
});

/** People who joined since the published site was built (functions/api/new.ts). Not knowing is the same as nobody,
 *  unless we knew of someone: a line that drops for a moment doesn't take them off the board. */
export const newQuery = queryOptions({
  queryKey: ["new-people"],
  queryFn: ({ client, queryKey }) =>
    file<NewPerson[]>("/api/new")
      .catch(() => file<NewPerson[]>("/api/new"))
      .catch(() => client.getQueryData<NewPerson[]>(queryKey) ?? []),
  staleTime: 15_000,
  refetchOnWindowFocus: true,
});

/** Which release and which code (lib/code.ts) are live now: a hundred bytes, never from the browser's own copy. */
export async function askLive() {
  const r = await fetch(asset("/version.json"), { cache: "no-store" });
  if (!r.ok) throw new Error(`version: ${r.status}`);
  return (await r.json()) as { version: string; code?: string };
}

/** Which release is live; empty until that is known. A page that is drawn with every release knows its own and says so
 *  (components/site/drawn.tsx), so nothing is asked until the tab has been open a while. */
export const versionQuery = queryOptions({
  queryKey: ["version"],
  queryFn: async () => (await askLive()).version,
  initialData: "",
  staleTime: 60_000,
  refetchInterval: 5 * 60_000, // only while the tab is visible
  refetchOnWindowFocus: true,
  retry: false,
});

/** What everyone's own page shows in the live release, as codes (app/pages.json): whether a profile is still right. */
export const pagesQuery = (live: string) =>
  queryOptions({
    queryKey: ["pages", live],
    queryFn: async () => {
      const r = await fetch(asset("/pages.json"), { cache: "no-store" });
      if (!r.ok) throw new Error(`pages: ${r.status}`);
      const { version, pages } = (await r.json()) as {
        version: string;
        pages: Record<string, string>;
      };
      // from the release before, or already the one after: ask again, or be told
      if (version !== live) throw new Error(`pages: of ${version}`);
      return pages;
    },
    retry: 2,
    gcTime: 60_000,
  });

/** What the site lists about one person, for whoever is signed in: their name in the header, the public half of the settings
 *  page and their chip on the board. It changes with a release, which settings tells people to wait for. null for someone the
 *  published site doesn't have yet. The id goes in the address, so never ask it for a "This is me" pick: that stays on the
 *  device (store.ts). */
export const personQuery = (id: string) =>
  queryOptions({
    queryKey: ["person", id],
    queryFn: () =>
      file<IndexPerson | null>(`/api/person?id=${encodeURIComponent(id)}`),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
/** Whoever that was asked about (freshness.tsx). */
export const anyPerson = { queryKey: ["person"] };

/** Everyone, for the page that finds someone who isn't signed in yet (join-form.tsx). */
export const claimIndexQuery = queryOptions({
  queryKey: ["claim-index"],
  queryFn: () =>
    file<{ people: Record<string, IndexPerson> }>("/claim-index.json"),
  staleTime: 5 * 60_000,
  refetchOnWindowFocus: true,
});

/** The signed-in owner's settings; null when signed out. */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async ({ signal }) => {
    const r = await api<Me>("/api/me", { signal });
    if (r.status === 401) return null;
    if (!r.ok) throw new Error(`me: ${r.status}`);
    return r.data as Me;
  },
  staleTime: 0,
  refetchOnWindowFocus: "always",
});

/** The owner's public repos, asked for when they open the picker. */
export const reposQuery = queryOptions({
  queryKey: ["my-repos"],
  queryFn: () => call<{ repos: OwnRepo[] }>("/api/me/repos"),
  staleTime: 60_000,
  retry: false,
});
export type OwnRepo = {
  name: string;
  description: string | null;
  stars: number;
  lang: string | null;
};

export type JoinStatus = {
  login: string;
  /** the listed profile this GitHub account matches; null for someone new */
  personId: string | null;
};

/** Whose GitHub was just connected; null when the sign-in pass has run out. Not checked on return, so a half-filled form stays. */
export const joinQuery = queryOptions({
  queryKey: ["join"],
  queryFn: async ({ signal }) => {
    const r = await api<JoinStatus>("/api/join", { signal });
    if (r.status === 401) return null;
    if (!r.ok) throw new Error(`join: ${r.status}`);
    return r.data as JoinStatus;
  },
  staleTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

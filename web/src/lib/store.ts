import { create } from "zustand";
import { type PersistStorage, persist } from "zustand/middleware";

// State that several distant parts of the page share. Server data is not here: that is lib/query.ts. Filters are not
// here either: they live in the URL (nuqs), so a view can be shared.

/** What this browser remembers. Nothing here leaves the device. */
type Device = {
  /** the profile picked with "This is me" */
  picked: string | null;
  /** the last few profiles opened from search, newest first */
  recent: string[];
  /** profile ids that dismissed the "Link LeetCode" nudge on this browser */
  dismissedLeetCode: string[];
};

const ME = "standings:me";
const RECENT = "standings:recent";
const LC = "standings:leetcode-nudge";

const strings = (raw: string | null): string[] => {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};

// The same two keys the site has always used, so nobody loses their pick. Storage can be blocked, so every touch is
// guarded; the state then lasts as long as the page.
const storage: PersistStorage<Device> = {
  getItem: () => {
    try {
      return {
        state: {
          picked: localStorage.getItem(ME),
          recent: strings(localStorage.getItem(RECENT)),
          dismissedLeetCode: strings(localStorage.getItem(LC)),
        },
      };
    } catch {
      return null;
    }
  },
  setItem: (_, { state }) => {
    try {
      if (state.picked) localStorage.setItem(ME, state.picked);
      else localStorage.removeItem(ME);
      localStorage.setItem(RECENT, JSON.stringify(state.recent));
      localStorage.setItem(LC, JSON.stringify(state.dismissedLeetCode));
    } catch {}
  },
  removeItem: () => {
    try {
      localStorage.removeItem(ME);
      localStorage.removeItem(RECENT);
      localStorage.removeItem(LC);
    } catch {}
  },
};

export const useDevice = create<Device>()(
  persist((): Device => ({ picked: null, recent: [], dismissedLeetCode: [] }), {
    name: "standings",
    storage,
  }),
);

export const setPicked = (picked: string | null) =>
  useDevice.setState({ picked });
export const pushRecent = (id: string) =>
  useDevice.setState((s) => ({
    recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 4),
  }));
export const dropRecent = (id: string) =>
  useDevice.setState((s) => ({ recent: s.recent.filter((x) => x !== id) }));

/** "Not now" on the "Link LeetCode" nudge: gone for good on this browser, for that profile only. */
export const dismissLeetCodeNudge = (id: string) =>
  useDevice.setState((s) => ({
    dismissedLeetCode: [
      ...s.dismissedLeetCode.filter((x) => x !== id),
      id,
    ].slice(-20),
  }));

/** Which release a page was drawn from. A person's own page is kept while nothing on it changes, so its release can be an
 *  old one; what counts there is `stamp`, the code of what it shows (lib/profile.ts). */
export type Drawn = { version: string; id?: string; stamp?: string };

/** What the page is doing right now; gone on reload. */
type Page = {
  /** null on a page that shows nothing from a release: it is never out of date */
  drawn: Drawn | null;
  /** the signed-in owner's profile id */
  session: string | null;
  searchOpen: boolean;
  /** the board row to draw and go to */
  goal: string | null;
  /** something newer is live than what this page shows */
  outdated: boolean;
  /** events on /activity this browser hasn't been shown (lib/seen.ts) */
  feedNews: number;
  /** the ones that were new when it was opened, by key; null before that */
  feedFresh: string[] | null;
};

export const usePage = create<Page>()(() => ({
  drawn: null,
  session: null,
  searchOpen: false,
  goal: null,
  outdated: false,
  feedNews: 0,
  feedFresh: null,
}));

// The claim API sets a readable `bt_in` cookie with the owner's profile id (a public id, never a secret). The real
// session is an HttpOnly cookie the page can't read.
function readSession(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)bt_in=([^;]+)/);
  try {
    return m ? decodeURIComponent(m[1]!) : null;
  } catch {
    return null;
  }
}

/** Reads the cookie again: after signing out or unclaiming here, or on return from another tab. */
export const syncSession = () => {
  const session = readSession();
  document.documentElement.toggleAttribute("data-in", !!session);
  usePage.setState({ session });
};

if (typeof window !== "undefined") {
  // after create, so the first render still matches the static HTML and the real value follows straight after
  syncSession();
  // another tab picked "This is me", or opened someone from search
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === ME || e.key === RECENT || e.key === LC)
      void useDevice.persist.rehydrate();
  });
}

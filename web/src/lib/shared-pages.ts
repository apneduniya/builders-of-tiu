// The shared pages that most releases change nothing on, and exactly what each one shows. Like a profile (profile.ts) they
// are kept until that changes: the page draws from the function here and from nothing else (data.ts), and the script that
// puts a release live compares it with the one before (scripts/release.ts).
//
// The time a release was made is new every time, so none of these may give it away. Only what follows from it: applications
// have closed, a hackathon is over, the day the numbers are from.
import type { Hackathon } from "@pipeline/hackathons";
import { codingNumbers } from "@/features/guides/numbers";
import { closed, dayMonth, inWords, over } from "./hackathon-text";
import { stampOf } from "./profile";
import type { Release } from "./release";
import { hackathonLd } from "./structured-data";

type Shown = Pick<Release, "snapshot" | "hackathons">;

/** A hackathon in a list, and whether applications have closed. */
export type Listed = { e: Hackathon; closed: boolean };

const madeAt = (r: Shown) => Date.parse(r.snapshot.generatedAt);
const ahead = (r: Shown): Listed[] => {
  const now = madeAt(r);
  return (r.hackathons?.events ?? [])
    .filter((e) => !over(e, now))
    .map((e) => ({ e, closed: closed(e, now) }));
};

const shown = {
  "/method/": (r: Shown) => ({ scoringVersion: r.snapshot.scoringVersion }),
  "/coding-at-tiu/": (r: Shown) => ({
    n: codingNumbers(r.snapshot.people),
    asOf: new Date(r.snapshot.generatedAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }),
  }),
  "/hackathons/": (r: Shown) => ({
    events: ahead(r),
    checked: r.hackathons && dayMonth(r.hackathons.checkedAt),
  }),
};

type Pages = { [P in keyof typeof shown]: ReturnType<(typeof shown)[P]> };
/** What each page shows, by its address. */
export const SHOWN: { [P in keyof Pages]: (r: Shown) => Pages[P] } = shown;

export const hackathonPath = (slug: string) => `/hackathons/${slug}/`;

/** One hackathon's own page, or null when nobody listed it. One that is over stays for whoever has the link. */
export function hackathonOf(r: Shown, slug: string) {
  const e = r.hackathons?.events.find((x) => x.slug === slug);
  if (!r.hackathons || !e) return null;
  const now = madeAt(r);
  const done = over(e, now);
  return {
    e,
    done,
    closed: done || closed(e, now),
    words: inWords(e, now),
    ld: done ? null : hackathonLd(e, now),
    checked: done ? null : dayMonth(r.hackathons.checkedAt),
    others: nearest(e, ahead(r)),
  };
}

/** The three closest to it in time. */
function nearest(e: Hackathon, events: Listed[]) {
  const at = (x: Hackathon) => Date.parse(x.starts ?? x.applyBy ?? "") || 0;
  return events
    .filter((x) => x.e.slug !== e.slug)
    .sort((a, b) => Math.abs(at(a.e) - at(e)) - Math.abs(at(b.e) - at(e)))
    .slice(0, 3)
    .sort((a, b) => at(a.e) - at(b.e));
}

/** The code of each of these pages in this release, by address. No id of a person has a slash, so the two can share a list. */
export const sharedStampsOf = (r: Shown): Record<string, string> =>
  Object.fromEntries([
    ...Object.entries(SHOWN).map(([path, of]) => [path, stampOf(of(r))]),
    ...(r.hackathons?.events ?? []).map(({ slug }) => [
      hackathonPath(slug),
      stampOf(hackathonOf(r, slug)),
    ]),
  ]);

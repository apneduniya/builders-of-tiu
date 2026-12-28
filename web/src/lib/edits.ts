import {
  cleanLinkedIn,
  DEPARTMENTS,
  type PinCard,
  readCards,
  readPins,
  yearFromClass,
} from "@pipeline/claims-shared";
import type { Person, Repo } from "./types";

/** What the database knows of someone who claimed their profile, and a release may not have yet. */
export type Edit = {
  /** the GitHub account: a page moves when its owner changes their username, this doesn't */
  github_id: string;
  class_of: number | null;
  dept: string | null;
  linkedin: string | null;
  pins: string | null;
  pin_cards: string | null;
};

const fromCard = (c: PinCard): Repo => ({
  ...c,
  counts: false,
  note: "",
  commits: 0,
});

/** The picked projects in the order picked: as the release has them, else as GitHub described them when they were picked. */
function pinned(repos: Repo[], e: Edit): Repo[] {
  const known = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const cards = new Map(
    readCards(e.pin_cards).map((c) => [c.name.toLowerCase(), c]),
  );
  return readPins(e.pins).flatMap((n) => {
    const k = n.toLowerCase();
    const card = cards.get(k);
    return known.get(k) ?? (card ? fromCard(card) : []);
  });
}

/**
 * People as they are now: a release plus what its owners have changed since. Only what is shown changes, never a score or
 * a rank. Something cleared stays as it was until the next release, which knows what the site would show instead.
 */
export function withEdits(
  people: Person[],
  edits: Edit[],
  now = Date.now(),
): Person[] {
  const of = new Map(edits.map((e) => [e.github_id, e]));
  return people.map((p) => {
    const e = p.ghId ? of.get(p.ghId) : undefined;
    if (!e) return p.claimed ? { ...p, claimed: false } : p; // unclaimed since
    const dept = (DEPARTMENTS as readonly string[]).includes(e.dept ?? "");
    const repos = p.gh ? pinned(p.gh.repos, e) : [];
    return {
      ...p,
      claimed: true,
      year: e.class_of ? yearFromClass(e.class_of, now) : p.year,
      dept: dept ? e.dept : p.dept,
      linkedin: cleanLinkedIn(e.linkedin) ?? p.linkedin,
      gh: p.gh && repos.length ? { ...p.gh, repos, pinned: true } : p.gh,
    };
  });
}

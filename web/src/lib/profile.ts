// Everything a person's own pages show, worked out from one release. Pure, because two sides need the same answer: the pages
// draw from it and from nothing else (data.ts), and the script that puts a release live compares it with the one before, so
// only the pages it changes are drawn again (scripts/release.ts). Most releases change a handful of 600.
//
// So it holds what is shown, as it is shown: the drawing of the board, not everyone's scores, or one point for anyone would
// be news on every page.

import { createHash } from "node:crypto";
import { type Field, fieldOf } from "@/features/profile/field";
import { type Race, raceOf } from "@/features/profile/race";
import { fastestWayUp, type Tip } from "./advice";
import { type FeedItem, itemOf } from "./feed-item";
import { displayName } from "./format";
import { type Listing, listingsOf } from "./listings";
import { bqGain, type Payoff, payoff } from "./payoff";
import { moreLike, type Tile, tilesOf } from "./project-tiles";
import type { Release } from "./release";
import { everyoneOn } from "./rows";
import type { BoardId, Level, Person, Row } from "./types";

/** How far the next person is: "0.1 BQ behind" whoever is a place up or, at #1, "0.1 BQ ahead of" the runner-up. */
export type Gap = { text: string; who: { id: string; name: string } };

export type Profile = {
  p: Person;
  /** how many hold a rank on each board this person ranks on; 0 where they don't, as it is only shown beside a rank */
  of: Record<BoardId, number>;
  /** the board they are shown on: GitHub, else LeetCode */
  board: BoardId | null;
  /** the board's own line on what they stand out for */
  why: string | null;
  gap: Gap | null;
  tip: Tip | null;
  /** what the tip earns: a better rank, else more BQ */
  pay: Payoff | null;
  more: Omit<Payoff, "rank"> | null;
  /** everyone on the board as squares, with this person's marked; null without a rank */
  field: { of: number; squares: Field } | null;
  /** the people just above and below */
  around: Row[];
  /** their place among their year, once a few of them are here */
  inYear: { place: number; of: number } | null;
  /** the LeetCode board as well, for someone shown on GitHub's */
  lcGap: Gap | null;
  lcTip: Tip | null;
  race: Race | null;
  recent: FeedItem[];
  /** pictures, stacks and links of their projects, by name; a project we haven't looked at isn't in it */
  projects: Record<string, Omit<Release["projects"][string], "checkedAt">>;
  /** their projects that have a page of their own (listings.ts), by the end of its address */
  pages: Record<string, ProjectPage>;
};

/** One project's own page: what it says, who wrote it, and three others to look at after it. */
export type ProjectPage = Omit<Listing, "person" | "slug" | "project"> & {
  project: Omit<Listing["project"], "contributors">;
  crew: Crew[];
  next: Tile[];
};

/** Someone who wrote part of a project: a person on the site, or only their GitHub account. */
export type Crew = { login: string; commits: number } & (
  | {
      id: string;
      name: string;
      avatar: boolean;
      claimed: boolean;
      level: Level | null;
      rank: number | null;
    }
  | { id: null }
);

function gapOf(ranked: Row[], me: Row | undefined): Gap | null {
  if (!me?.rank) return null;
  const first = me.rank === 1;
  const who = ranked.find((r) => r.rank === (first ? 2 : me.rank! - 1));
  if (!who) return null;
  const pts = Math.round(Math.abs(who.score - me.score) * 10) / 10;
  const bq = Math.round(Math.abs(who.bq - me.bq) * 10) / 10;
  const side = first ? "ahead of" : "behind";
  // lead with BQ, the number people see; points only when the BQ gap rounds to nothing
  const text =
    who.score === me.score
      ? "Tied on points with"
      : bq >= 0.1
        ? `${bq} BQ ${side}`
        : `${Math.max(pts, 0.1)} points ${side}`;
  return { text, who: { id: who.id, name: who.name } };
}

type Shown = Pick<Release, "snapshot" | "feed" | "projects"> &
  Partial<Pick<Release, "removed" | "added">>;

/** Everyone's profile in this release, each worked out when it is asked for. */
export function profilesOf({
  snapshot: s,
  feed,
  projects,
  added,
  removed = [],
}: Shown) {
  const board = (b: BoardId) => {
    const all = everyoneOn(s.people, b);
    return {
      all: new Map(all.map((r) => [r.id, r])),
      ranked: all.filter((r) => r.rank != null),
    };
  };
  const boards = { github: board("github"), leetcode: board("leetcode") };
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const of = {
    github: s.board.counts.rankedGithub,
    leetcode: s.board.counts.rankedLeetcode,
  };

  const byLogin = new Map(
    s.people.flatMap((p) => (p.github ? [[p.github.toLowerCase(), p]] : [])),
  );
  const gone = new Set(removed);
  /** The owner is always there: commits from an address GitHub doesn't know aren't counted for anyone. */
  const crewOf = ({ person: owner, repo: r, project }: Listing): Crew[] => {
    const all = project.contributors ?? [];
    const own = owner.github!.toLowerCase();
    return (
      all.some((c) => c.login.toLowerCase() === own)
        ? all
        : [{ login: owner.github!, commits: r.commits }, ...all]
    ).flatMap((c): Crew[] => {
      const p = byLogin.get(c.login.toLowerCase());
      // someone who was taken off isn't brought back by a commit
      if (!p)
        return gone.has(`/u/${c.login.toLowerCase()}/`)
          ? []
          : [{ ...c, id: null }];
      return [
        {
          ...c,
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          claimed: p.claimed,
          level: (p.gh ?? p.lc)?.level ?? null,
          rank: p.gh?.rank ?? null,
        },
      ];
    });
  };

  const listed = listingsOf({ snapshot: s, projects, added });
  const theirs = new Map<string, Listing[]>();
  for (const l of listed)
    theirs.set(l.person.id, [...(theirs.get(l.person.id) ?? []), l]);
  const tiles = tilesOf({ snapshot: s, projects, added }, listed);

  return (id: string): Profile | null => {
    const p = byId.get(id);
    if (!p) return null;
    const on: BoardId | null = p.gh ? "github" : p.lc ? "leetcode" : null;
    const main = p.gh ?? p.lc;
    const ranked = on ? boards[on].ranked : [];
    const mine = on ? boards[on].all.get(id) : undefined;
    const rank = main?.rank ?? null;
    const tip = main ? fastestWayUp(main.parts) : null;
    const pay =
      main && rank && tip
        ? payoff(
            { score: main.score, rank },
            tip,
            ranked.filter((r) => r.id !== id).map((r) => r.score),
          )
        : null;
    const place = ranked.findIndex((r) => r.id === id);
    const sameYear = p.year ? ranked.filter((r) => r.year === p.year) : [];
    const both = p.gh && p.lc;
    return {
      p: { ...p, name: displayName(p.name) },
      // for anyone else one more person ranked would be news on a page that never says it
      of: {
        github: p.gh?.rank ? of.github : 0,
        leetcode: p.lc?.rank ? of.leetcode : 0,
      },
      board: on,
      why: mine?.why ?? null,
      gap: gapOf(ranked, mine),
      tip,
      pay,
      more: main && tip && !pay ? bqGain(main, tip) : null,
      field:
        rank && place >= 0
          ? {
              of: ranked.length,
              squares: fieldOf(ranked, place, pay ?? undefined),
            }
          : null,
      around: rank
        ? ranked.filter((r) => r.rank! >= rank - 3 && r.rank! <= rank + 3)
        : [],
      inYear:
        rank && sameYear.length >= 5
          ? {
              place: sameYear.findIndex((r) => r.id === id) + 1,
              of: sameYear.length,
            }
          : null,
      lcGap: both
        ? gapOf(boards.leetcode.ranked, boards.leetcode.all.get(id))
        : null,
      lcTip: both ? fastestWayUp(p.lc!.parts) : null,
      race: raceOf(p, s.people, of.github),
      recent: feed.events
        .filter((e) => e.person === id)
        .slice(0, 3)
        .map((e) => itemOf(e, p, theirs.get(id))),
      projects: Object.fromEntries(
        (p.gh?.repos ?? []).flatMap((r) => {
          const known = projects[`${p.github}/${r.name}`];
          if (!known) return [];
          // shown only on a project's own page, through its crew
          // when it was last looked at is no news either: it would make their page a new one every week
          const { contributors: _, asked: __, checkedAt: ___, ...rest } = known;
          return [[r.name, rest]];
        }),
      ),
      pages: Object.fromEntries(
        (theirs.get(id) ?? []).map((l) => {
          const { person: _, slug, project, ...rest } = l;
          const {
            contributors: __,
            checkedAt: ___,
            ...shown
          } = project as typeof project & { checkedAt?: number };
          return [
            slug,
            {
              ...rest,
              project: shown,
              crew: crewOf(l),
              next: moreLike(l.page, tiles),
            },
          ];
        }),
      ),
    };
  };
}

/** A short code for what a page shows: the same code, the same page. */
export const stampOf = (shown: unknown) =>
  createHash("sha256").update(JSON.stringify(shown)).digest("hex").slice(0, 10);

/** The code of everyone's pages in this release. */
export function stampsOf(r: Shown): Record<string, string> {
  const profile = profilesOf(r);
  return Object.fromEntries(
    r.snapshot.people.map((p) => [p.id, stampOf(profile(p.id))]),
  );
}

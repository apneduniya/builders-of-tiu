import type { Instant } from "@/features/claim/client";
import type { Row, SearchEntry } from "./types";

// People who joined since this build (/api/new). The pages are files, so they aren't in them yet: these functions put them
// where the next publish will.

/** As much of a row as your own chip needs. The rest isn't known unless the row is on the page. */
export type Place = Pick<Row, "id" | "name" | "avatar" | "rank"> &
  Partial<Pick<Row, "photo" | "level" | "year" | "dept">>;

export type NewPerson = Instant & {
  id: string;
  login: string;
  number: number | null;
};

/** In board order, each with the rank they hold once all of them are in: `rank` counts only the published board. */
function placed(news: NewPerson[]) {
  return news
    .toSorted(
      (a, b) =>
        (a.rank ?? Number.POSITIVE_INFINITY) -
          (b.rank ?? Number.POSITIVE_INFINITY) || b.score - a.score,
    )
    .map((n, i) => ({ n, rank: n.rank === null ? null : n.rank + i }));
}

/** A published rank, moved down by the new people above it. */
const moved = (rank: number | null, news: NewPerson[]) =>
  rank === null
    ? null
    : rank + news.filter((n) => n.rank !== null && n.rank <= rank).length;

const rowOf = (n: NewPerson, rank: number | null): Row => ({
  id: n.id,
  name: n.name,
  github: n.login,
  leetcode: null,
  linkedin: n.linkedin,
  website: n.website,
  avatar: !!n.photo,
  photo: n.photo,
  claimed: true,
  year: n.year,
  dept: n.dept,
  rank,
  score: n.score,
  bq: n.bq,
  level: n.level,
  move: { d7: null, d30: null, d365: null, isNew: true },
  why: n.why,
  a: n.projects,
  b: n.prs,
  activity: n.activity,
});

/** The board (ranked first, then resting) with the new people in their places. Works on the top of a board too. */
export function withNew(rows: Row[], people: NewPerson[]): Row[] {
  const have = new Set(rows.map((r) => r.id));
  const news = people.filter((n) => !have.has(n.id));
  if (!news.length) return rows;
  const all = [
    ...rows.map((r) => ({ ...r, rank: moved(r.rank, news) })),
    ...placed(news).map(({ n, rank }) => rowOf(n, rank)),
  ];
  return all.sort(
    (a, b) =>
      (a.rank ?? Number.POSITIVE_INFINITY) -
        (b.rank ?? Number.POSITIVE_INFINITY) || b.score - a.score,
  );
}

/** One person's place on a board, the new people above them counted: what withNew gives them, without everyone's rows. `people`
 *  are only those the live release doesn't have, which is what /api/new answers. */
export function placeWithNew(
  row: Place | null,
  id: string,
  people: NewPerson[],
): Place | null {
  const news = people.filter((n) => n.id !== id);
  if (row) return news.length ? { ...row, rank: moved(row.rank, news) } : row;
  const joined = placed(people).find(({ n }) => n.id === id);
  return joined ? rowOf(joined.n, joined.rank) : null;
}

export function searchWithNew(
  list: SearchEntry[],
  people: NewPerson[],
): SearchEntry[] {
  const have = new Set(list.map((e) => e.id));
  const news = people.filter((n) => !have.has(n.id));
  if (!news.length) return list;
  const all = [
    ...list.map((e) => ({ ...e, gh: moved(e.gh, news) })),
    ...placed(news).map(({ n, rank }) => ({
      id: n.id,
      name: n.name,
      github: n.login,
      leetcode: null,
      avatar: !!n.photo,
      photo: n.photo,
      claimed: true,
      gh: rank,
      lc: null,
      bq: n.bq,
      level: n.level,
      year: n.year,
    })),
  ];
  // the list says it is in this order; those without a rank stay as they were
  return all.sort(
    (a, b) =>
      (a.gh ?? Number.MAX_SAFE_INTEGER) - (b.gh ?? Number.MAX_SAFE_INTEGER),
  );
}

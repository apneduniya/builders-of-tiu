import { VISIT_MS } from "./seen";
import type { BoardId } from "./types";

// "3 places up since your last visit": your rank on a board the last time this browser opened it. Kept in localStorage
// and never sent anywhere. Only good news comes back: the board ends up in screenshots, so a rank that fell, or stayed,
// says nothing (DESIGN.md, "You" chip).

type Rank = number | null; // null: resting, on the board with no rank
type Saved = { id: string; rank: Rank; at: number; from?: Rank };

export type Rise =
  | { places: number; rank: number }
  /** had no rank last time */
  | { places: null; rank: number };

export const rankKey = (board: BoardId) => `standings:rank:${board}`;

/** Opens a board: remembers your rank, and returns how far you rose since the visit before. The same visit, reloads
 *  included, gives the same answer. */
export function openRank(
  board: BoardId,
  id: string,
  rank: Rank,
  now: number,
): Rise | null {
  let was: Saved | null = null;
  try {
    was = JSON.parse(localStorage.getItem(rankKey(board)) ?? "null");
  } catch {}
  // someone else's rank (another account on this browser) is nothing to compare with
  const known = was?.id === id ? was : null;
  const from = known
    ? now - known.at < VISIT_MS
      ? known.from
      : known.rank
    : undefined;
  try {
    // JSON drops an undefined `from`: a first visit has nothing to compare with
    localStorage.setItem(
      rankKey(board),
      JSON.stringify({ id, rank, at: now, from } satisfies Saved),
    );
  } catch {}
  if (rank === null || from === undefined) return null;
  if (from === null) return { places: null, rank };
  return from > rank ? { places: from - rank, rank } : null;
}

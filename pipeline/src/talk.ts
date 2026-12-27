// Cheers, notes and comments on a project (ADR 0019): what the pages, the API and the pipeline agree on. No zod in here: every
// project page reads it. The rules for what someone sends are in talk-schema.ts.
import type { Level } from "./schema";

/** What someone can say with a cheer. */
export const NOTES = { useful: "Useful", design: "Great design", idea: "Clever idea", help: "I’d like to help build this" } as const;
export type Note = keyof typeof NOTES;

export const LONGEST = 300;

export type Someone = { id: string; name: string; avatar: boolean; level: Level | null };
export type Said = {
  id: string;
  by: Someone;
  at: string;
  text: string;
  /** what they said with their cheer, if they gave one */
  note: Note | null;
};
/** One that was taken away but was answered: its place is kept, not its words. */
export type Gone = { id: string; gone: true };
export type Thread = (Said | Gone) & { replies: Said[] };
export type Talk = {
  cheers: number;
  /** who gave which note, latest first; `none` cheered and left it at that */
  notes: { note: Note | "none"; n: number; who: Someone[] }[];
  threads: Thread[];
  /** the one who asks; missing when nobody is signed in */
  you?: { id: string; cheered: boolean; note: Note | null; /** they wrote part of it, so they can't cheer it */ crew: boolean; /** it is on their page: they can take comments off it */ maker: boolean };
};
export const isGone = (t: Said | Gone): t is Gone => "gone" in t;
export const NOBODY: Talk = { cheers: 0, notes: [], threads: [] };
export const countOf = (t: Talk) => t.threads.reduce((n, x) => n + (isGone(x) ? 0 : 1) + x.replies.length, 0);

/** Names the pages that show what is said about a repo (web/src/lib/release.ts has the other tags). */
export const talkTag = (repo: string) => `talk:${repo.toLowerCase()}`;

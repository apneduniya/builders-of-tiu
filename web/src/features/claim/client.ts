// Talking to the claim API from the browser.
import type { Level } from "@/lib/types";

/** Someone's place on the board, worked out as they join, until the published site has it (pipeline/src/instant.ts). */
export type Instant = {
  name: string;
  photo: string | null;
  rank: number | null;
  of: number;
  bq: number;
  level: Level;
  score: number;
  why: string;
  linkedin: string | null;
  website: string | null;
  year: string | null;
  dept: string | null;
  /** the last 35 days, as on the board */
  activity: number[];
  projects: number;
  prs: number;
  parts: { key: string; label: string; points: number; max: number }[];
};

export type Me = {
  personId: string;
  login: string;
  /** the order people claimed in, 1 first */
  number: number | null;
  claimedAt: string;
  classOf: number | null;
  dept: string | null;
  linkedin: string | null;
  /** repos picked for the profile, in order; empty while the site chooses */
  pins: string[];
  leetcode: string | null;
  leetcodeVerifiedAt: string | null;
  /** when the GitHub App for verified private work was installed, or null */
  privateVerifiedAt: string | null;
  /** null: nothing to show, or already on the board */
  instant: Instant | "waiting" | null;
  challenge: {
    handle: string;
    code: string;
    expiresAt: number;
    queued: boolean;
  } | null;
};

/**
 * What was worked out for someone is cleared once a release has them (pipeline/src/instant.ts). A tab from before that
 * release doesn't have them in its lists yet, so what it knew of them stays until it catches up.
 */
export const keepInstant = (me: Me, before: Me | null | undefined): Me =>
  me.instant === null &&
  before?.personId === me.personId &&
  before.instant !== "waiting"
    ? { ...me, instant: before.instant }
    : me;

/** What the API says when it refuses: one message, and for a form, what is wrong with each field. */
type Said = {
  message?: string;
  field?: string;
  errors?: Record<string, string>;
};

export async function api<T>(
  path: string,
  init?: RequestInit,
): Promise<{
  ok: boolean;
  status: number;
  data: T & Said;
}> {
  const r = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: init?.body
      ? { "Content-Type": "application/json", ...init.headers }
      : init?.headers,
  });
  const data = (await r.json().catch(() => ({}))) as T & Said;
  return { ok: r.ok, status: r.status, data };
}

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0: no answer at all */
    readonly status: number,
    readonly field?: string,
    readonly errors?: Record<string, string>,
  ) {
    super(message);
  }
}

/** `api`, but anything except success throws with words fit to show. For useMutation. */
export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await api<T>(path, init).catch(() => null);
  if (!r) throw new ApiError("You look offline. Try again.", 0);
  if (!r.ok)
    throw new ApiError(
      r.data.message ?? "That didn't work. Try again.",
      r.status,
      r.data.field,
      r.data.errors,
    );
  return r.data;
}

// Redrawing pages from outside Next: the claim API after someone changes their profile, and the pipeline after a release.
import type { Env } from "./core";

export type Next = {
  fetch: (req: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
};

const INTERNAL = "/internal/";
export const isInternal = (path: string) => path.startsWith(INTERNAL);

/** An id as it is in an address (pipeline/src/schema.ts). */
const ID = /^[\w.-]{1,80}$/;

/**
 * What a release puts out of date (the tags are in src/lib/release.ts). Everyone's own page is left as it is unless it is
 * named: most releases change a handful of them. Without the names, all of them go.
 */
export function outOfDate({
  profiles,
  frame,
  again,
}: {
  profiles?: unknown;
  frame?: unknown;
  /** only these people's pages, and nothing else */
  again?: unknown;
}): string[] {
  const ids = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((id) => typeof id === "string" && ID.test(id));
  if (ids(again)) return again.map((id) => `owner:${id}`);
  const named = ids(profiles);
  return [
    "release",
    ...(frame === false ? [] : ["frame"]),
    ...(named ? profiles.map((id) => `owner:${id}`) : ["profiles"]),
  ];
}

/** Marks every page drawn from these tags as out of date: whoever asks next gets a new one (src/app/internal/revalidate). */
export async function redraw(
  next: Next,
  env: Env,
  ctx: ExecutionContext,
  origin: string,
  tags: string[],
) {
  const res = await next.fetch(
    new Request(new URL(`${INTERNAL}revalidate/`, origin), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags }),
    }),
    env,
    ctx,
  );
  if (!res.ok) throw new Error(`redraw: ${res.status}`);
}

/** Same length of work whether or not the key is right. */
export async function sameKey(given: string | null, key: string | undefined) {
  if (!given || !key || key.length < 32) return false;
  const digest = (s: string) =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [a, b] = (await Promise.all([digest(given), digest(key)])).map(
    (d) => new Uint8Array(d),
  );
  let diff = 0;
  for (let i = 0; i < a!.length; i++) diff |= a![i]! ^ b![i]!;
  return diff === 0;
}

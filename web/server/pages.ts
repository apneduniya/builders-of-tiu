// Redrawing pages from outside Next: the claim API after someone changes their profile, and the pipeline after a release.
import type { Env } from "./core";

export type Next = {
  fetch: (req: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
};

const INTERNAL = "/internal/";
export const isInternal = (path: string) => path.startsWith(INTERNAL);

/** An id as it is in an address (pipeline/src/schema.ts). */
const ID = /^[\w.-]{1,80}$/;
/** The address of a shared page, with both its slashes. */
const PATH = /^\/([\w-]{1,120}\/){1,2}$/;

/**
 * What a release puts out of date (the tags are in src/lib/release.ts). Everyone's own page is left as it is unless it is
 * named: most releases change a handful of them. So are the shared pages in src/lib/shared-pages.ts, named by address.
 * Without the names, all of them go.
 */
export function outOfDate({
  profiles,
  pages,
  frame,
  again,
}: {
  profiles?: unknown;
  pages?: unknown;
  frame?: unknown;
  /** only these people's pages, and nothing else */
  again?: unknown;
}): string[] {
  const all = (v: unknown, are: RegExp): v is string[] =>
    Array.isArray(v) && v.every((x) => typeof x === "string" && are.test(x));
  if (all(again, ID)) return again.map((id) => `owner:${id}`);
  return [
    "release",
    ...(frame === false ? [] : ["frame"]),
    ...(all(profiles, ID) ? profiles.map((id) => `owner:${id}`) : ["profiles"]),
    // the watcher and the Worker are deployed at different moments, and one from before doesn't name them
    ...(all(pages, PATH) ? pages.map((path) => `page:${path}`) : ["shared"]),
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

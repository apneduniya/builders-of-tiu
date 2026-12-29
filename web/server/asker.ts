import { currentClaim, type Env, pageOf } from "./core";

/** The signed-in owner, with the page they have now: what is said about projects names people by their page, and that moves
 *  with their GitHub username. Apart from talk.ts, which the pages read too. */
export async function asker(env: Env, request: Request) {
  const c = await currentClaim(env, request);
  return c && { ...c, person_id: await pageOf(env, c) };
}

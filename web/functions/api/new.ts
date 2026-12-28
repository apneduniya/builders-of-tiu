// GET /api/new: people who joined since the published site was built, so the board, search and their own page can show them
// to everyone at once. Public facts only, the same the next publish puts in the site (pipeline/src/instant.ts). Empty
// most of the time: the next publish has them, and then they are left out here.
import { type Ctx, claimIndex, json } from "../../server/core";

export const onRequestGet = async ({ env }: Ctx) => {
  // Both at once, and the database from whichever copy is nearest: it lives in Europe and most visitors are in India. A copy
  // is a moment behind, which nobody can tell from joining a moment later.
  // Each has a photo of about 5 KB in it, so whoever the instant-join service knows is published isn't read at all. The newest
  // first, so people it hasn't marked yet never push them out.
  const asking = env.DB.withSession("first-unconstrained")
    .prepare(
      `SELECT i.github_id, i.data, c.person_id, c.login, c.number FROM instant i JOIN claims c ON c.github_id = i.github_id
     WHERE i.data IS NOT NULL AND i.published_at IS NULL AND c.hidden = 0 ORDER BY c.claimed_at DESC LIMIT 200`,
    )
    .all<{
      github_id: string;
      data: string;
      person_id: string;
      login: string;
      number: number | null;
    }>();
  const [{ results }, { byNode: listed }] = await Promise.all([
    asking,
    claimIndex(env),
  ]);
  const people = results
    .filter((r) => !listed[r.github_id])
    .reverse()
    .map((r) => ({
      ...JSON.parse(r.data),
      id: r.person_id,
      login: r.login,
      number: r.number,
    }));
  const res = json(people);
  // a burst of visitors asks once every few seconds each, not on every page
  res.headers.set("Cache-Control", "public, max-age=5");
  return res;
};

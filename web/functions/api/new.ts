// GET /api/new: people who joined since the published site was built, so the board, search and their own page can show them
// to everyone at once. Public facts only, the same the next publish puts in the site (pipeline/src/instant.ts). Empty
// most of the time: the next publish has them, and then they are left out here.
import { type Ctx, claimIndex, json } from "../../server/core";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const { results } = await env.DB.prepare(
    `SELECT i.github_id, i.data, c.person_id, c.login, c.number FROM instant i JOIN claims c ON c.github_id = i.github_id
     WHERE i.data IS NOT NULL AND c.hidden = 0 ORDER BY c.claimed_at LIMIT 200`,
  ).all<{
    github_id: string;
    data: string;
    person_id: string;
    login: string;
    number: number | null;
  }>();
  const listed = results.length
    ? (await claimIndex(env, request)).byNode
    : ({} as Record<string, string>);
  const people = results
    .filter((r) => !listed[r.github_id])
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

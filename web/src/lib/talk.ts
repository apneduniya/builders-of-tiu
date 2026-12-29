import "server-only";
import { NOBODY, type Talk, talkTag } from "@pipeline/talk";
import { talkOn } from "../../server/talk";
import { bindings } from "./cloudflare";
import { drawnFrom } from "./release";

/** What is said about a project, for its page: drawn again when someone cheers or comments. */
export async function talkAbout(repo: string): Promise<Talk> {
  await drawnFrom(talkTag(repo));
  const env = bindings();
  return env ? talkOn(env, repo) : NOBODY;
}

/** How many cheers each project has, by repo in lower case, for the gallery. */
export async function cheerCounts(): Promise<Map<string, number>> {
  await drawnFrom("cheers");
  const env = bindings();
  if (!env) return new Map();
  const { results } = await env.DB.prepare(
    "SELECT x.repo, COUNT(*) AS n FROM cheers x JOIN claims c ON c.github_id = x.github_id GROUP BY x.repo",
  ).all<{ repo: string; n: number }>();
  return new Map(results.map((r) => [r.repo, r.n]));
}

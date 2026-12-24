// This site's own repository on GitHub, for the "Star" button (web/src/components/site/star-link.tsx). Read here, not in
// the visitor's browser, so opening the site never asks GitHub for anything. Writes data/public/repo.json.
// usage: bun src/repo.ts
import { z } from "zod";
import { paths, writeJson } from "./lib/paths";

export const RepoStats = z.object({ schema: z.literal(1), checkedAt: z.string(), stars: z.number().int().nonnegative() });
export type RepoStats = z.infer<typeof RepoStats>;

if (import.meta.main) {
  const res = await fetch("https://api.github.com/repos/apneduniya/builders-of-tiu", {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "BuildersOfTIU (+https://buildersof.tech)" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const { stargazers_count } = z.object({ stargazers_count: z.number() }).parse(await res.json());
  await writeJson(paths.repo, RepoStats.parse({ schema: 1, checkedAt: new Date().toISOString(), stars: stargazers_count }));
  console.log(`repo: ${stargazers_count} stars`);
}

import { mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..", "..", "..", "data");
// Photos, project covers and site icons. The watcher keeps them out of web/public: there they would be packed into a deploy.
const pictures = process.env.PICTURES_DIR || join(import.meta.dir, "..", "..", "..", "web", "public");

export const paths = {
  root,
  avatars: join(pictures, "avatars"),
  favicons: join(pictures, "favicons"), // live links in the feed (favicons.ts)
  projectShots: join(pictures, "projects"), // pictures on project cards (projects.ts)
  private: join(root, "private"),
  cache: join(root, "cache"),
  pushes: join(root, "cache", "pushes"), // when GitHub got what, one file per person, asked again after a push (sources/github.ts)
  public: join(root, "public"),
  candidates: join(root, "private", "candidates.json"),
  seeds: join(root, "private", "seeds.yaml"),
  eventSeeds: join(root, "private", "events", "seeds.yaml"),
  manual: join(root, "private", "manual.yaml"),
  suppress: join(root, "private", "suppress.yaml"),
  removed: join(root, "private", "removed.json"), // addresses that lead to the board now (removed.ts)
  removedAccounts: join(root, "private", "removed-accounts.json"), // whose account each name taken off by hand is (removed.ts)
  unsafeByHand: join(root, "private", "unsafe-links.yaml"), // sites never linked to (safe-links.ts)
  unsafe: join(root, "cache", "unsafe-links.json"), // links a release leaves out (safe-links.ts)
  people: join(root, "private", "people.json"),
  snapshot: join(root, "public", "snapshot.json"),
  activity: join(root, "public", "activity.json"), // the activity feed (feed.ts)
  projects: join(root, "public", "projects.json"), // what project cards show (projects.ts)
  hackathons: join(root, "public", "hackathons.json"), // upcoming ones near TIU (hackathons.ts)
  repo: join(root, "public", "repo.json"), // this site's own stars on GitHub (repo.ts)
  claims: join(root, "private", "claims.json"), // exported from the site database by claims-sync.ts
  submitted: join(root, "private", "submitted.json"), // projects people added, exported with the claims (submitted.ts)
  talkSeen: join(root, "cache", "talk-seen.json"), // up to when Adarsh has heard of comments (talk-news.ts)
  picks: join(root, "private", "picks.json"), // which other projects go on /projects, and what they do (pick.ts)
  joined: join(root, "private", "joined"), // GitHub data of people who just joined, one file each (instant.ts)
  claimsPending: join(root, "private", "claims-pending.json"), // logins to fetch for changes not live yet; the watcher deletes it after a release
};

for (const dir of [paths.private, paths.cache, paths.pushes, paths.public]) mkdirSync(dir, { recursive: true });

export async function readJson<T>(file: string, fallback: T): Promise<T> {
  const f = Bun.file(file);
  return (await f.exists()) ? ((await f.json()) as T) : fallback;
}

/** Written beside the file and swapped in, one write at a time, so a stopped job never leaves half a file. */
export function writeJson(file: string, data: unknown): Promise<void> {
  const text = JSON.stringify(data, null, 1);
  const next = writing.catch(() => {}).then(async () => {
    await Bun.write(`${file}.tmp`, text);
    renameSync(`${file}.tmp`, file);
  });
  writing = next;
  return next;
}
let writing: Promise<void> = Promise.resolve();

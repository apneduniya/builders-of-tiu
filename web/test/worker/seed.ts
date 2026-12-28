// The made-up release the Worker draws from in the sign-in tests, laid out like the data bucket (scripts/release.ts).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { claimIndexOf } from "../../src/lib/claim-index";
import { stampsOf } from "../../src/lib/profile";
import type { Release } from "../../src/lib/release";
import { sharedStampsOf } from "../../src/lib/shared-pages";

const out = process.argv[2]!;
const fixture = join(import.meta.dir, "..", "..", ".fixture");
const read = (f: string) => JSON.parse(readFileSync(join(fixture, f), "utf8"));
const snapshot = read("snapshot.json") as Release["snapshot"];
const release = (version: string, snapshot: Release["snapshot"]): Release => {
  const shown = { snapshot, feed: read("activity.json"), projects: {} };
  const hackathons = read("hackathons.json") as Release["hackathons"];
  return {
    version,
    ...shown,
    hackathons,
    repo: read("repo.json"),
    removed: [],
    pages: { ...stampsOf(shown), ...sharedStampsOf({ snapshot, hackathons }) },
  };
};
// the next one, in which the last person has another name
const next = structuredClone(snapshot);
next.people.at(-1)!.name = "Someone Renamed";
mkdirSync(join(out, "releases"), { recursive: true });
const files: { key: string; file: string }[] = [];
const write = (key: string, data: unknown) => {
  const file = join(out, key);
  writeFileSync(file, JSON.stringify(data));
  files.push({ key, file });
};
write("releases/fixture.json", release("fixture", snapshot));
write("releases/fixture-2.json", release("fixture-2", next));
write("claim-index.json", claimIndexOf(snapshot.people));
write("current.json", {
  version: "fixture",
  people: snapshot.people.length,
});
// what `wrangler r2 bulk put` puts in the bucket (serve.sh)
writeFileSync(join(out, "files.json"), JSON.stringify(files));

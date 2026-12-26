// The made-up release the Worker draws from in the sign-in tests, laid out like the data bucket (scripts/release.ts).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { claimIndexOf } from "../../src/lib/claim-index";
import type { Release } from "../../src/lib/release";

const out = process.argv[2]!;
const fixture = join(import.meta.dir, "..", "..", ".fixture");
const read = (f: string) => JSON.parse(readFileSync(join(fixture, f), "utf8"));
const snapshot = read("snapshot.json") as Release["snapshot"];
const release: Release = {
  version: "fixture",
  snapshot,
  feed: read("activity.json"),
  projects: {},
  hackathons: read("hackathons.json"),
  repo: read("repo.json"),
  removed: [],
};
mkdirSync(join(out, "releases"), { recursive: true });
const write = (f: string, data: unknown) =>
  writeFileSync(join(out, f), JSON.stringify(data));
write("releases/fixture.json", release);
write("releases/fixture-2.json", { ...release, version: "fixture-2" });
write("claim-index.json", claimIndexOf(snapshot.people));
write("current.json", {
  version: release.version,
  people: snapshot.people.length,
});

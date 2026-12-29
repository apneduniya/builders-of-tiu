import { afterEach, expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixture } from "@pipeline/fixture";
import { listingsOf } from "./listings";

mock.module("server-only", () => ({}));
const { fromFiles } = await import("./release-files");

const real = { cwd: process.cwd(), snapshot: process.env.SNAPSHOT_PATH };
const dirs: string[] = [];
afterEach(() => {
  process.chdir(real.cwd);
  if (real.snapshot) process.env.SNAPSHOT_PATH = real.snapshot;
  else delete process.env.SNAPSHOT_PATH;
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

// the pipeline keeps these two in data/private; made-up data has them beside the snapshot (pipeline/src/fixture.ts)
test.each([
  ["the pipeline's own folders", "private"],
  ["made-up data in one folder", "public"],
])("projects people added are there, from %s", async (_, where) => {
  const { snapshot, feed } = fixture(20, Date.parse("2026-12-20T06:00:00Z"));
  const maker = snapshot.people.find((p) => p.gh)!;
  const root = mkdtempSync(join(tmpdir(), "tiu-files-"));
  dirs.push(root);
  const put = (folder: string, file: string, data: unknown) =>
    writeFileSync(join(root, "data", folder, file), JSON.stringify(data));
  for (const d of ["web", "data/public", "data/private"])
    mkdirSync(join(root, d), { recursive: true });
  put("public", "snapshot.json", snapshot);
  put("public", "activity.json", feed);
  put(where, "submitted.json", [
    {
      repo: `${maker.github}/snip`,
      person: maker.id,
      name: "Snip",
      does: "Cuts long links short",
      kind: "tools",
      tag: null,
      live: "https://snip.example.com/",
      about: null,
      demo: null,
      looking: [],
      shots: [],
      stars: 0,
      lang: null,
      added: "2026-12-01",
    },
  ]);
  process.chdir(join(root, "web"));
  if (where === "public")
    process.env.SNAPSHOT_PATH = join(root, "data/public/snapshot.json");
  else delete process.env.SNAPSHOT_PATH;
  const titles = listingsOf(await fromFiles()).map((l) => l.title);
  expect(titles).toEqual(["Snip"]);
});

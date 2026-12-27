import { expect, test } from "bun:test";
import { everyFile, type Stored, sortBuilds } from "./old-builds";

const HOUR = 3_600_000;
const now = Date.parse("2026-12-28T12:00:00Z");
const id = (name: string) => name.padEnd(21, "_");
const page = (name: string) => `<script>"b":"${id(name)}"</script>`;
const MB = 1_000_000;
/** A build's files, the newest this many hours old. */
const build = (name: string, hours: number, files = 3): Stored[] =>
  Array.from({ length: files }, (_, i) => ({
    key: `incremental-cache/${id(name)}/${String(i).padStart(64, "a")}.${i ? "cache" : "fetch"}`,
    size: MB,
    at: now - (hours + i) * HOUR,
  }));
const names = (files: Stored[], live: string, before: string | null, t = now) =>
  Object.values(sortBuilds(files, live, before, t)).map((builds) =>
    builds.map((b) => b.id.replace(/_+$/, "")),
  );

test("the live build, the one before it and those of the last day stay; the rest go, whole", () => {
  // a quiet week: nobody opened a page of the live build for three days
  const files = [
    ...build("oldest", 200),
    ...build("older", 24.1, 40),
    ...build("yesterday", 23.9),
    ...build("before", 100),
    ...build("live", 72),
  ];
  const { stay, go } = sortBuilds(files, page("live"), page("before"), now);
  expect(stay.map((b) => b.id)).toEqual(
    ["yesterday", "before", "live"].map(id),
  );
  expect(go.map((b) => [b.id, b.keys.length, b.bytes])).toEqual([
    [id("oldest"), 3, 3 * MB],
    [id("older"), 40, 40 * MB],
  ]);
});

test("one new file is enough to keep a build: it may be going up right now", () => {
  const upload = [...build("next", 300), ...build("next", 0, 1)];
  expect(
    names([...build("live", 90), ...upload], page("live"), page("live")),
  ).toEqual([["live", "next"], []]);
});

test("after going back, the old build that is live again stays", () => {
  const files = [
    ...build("again", 500),
    ...build("bad", 30),
    ...build("next", 0),
  ];
  expect(names(files, page("again"), null)).toEqual([
    ["again", "next"],
    ["bad"],
  ]);
  expect(names(files, page("next"), page("again"))).toEqual([
    ["again", "next"],
    ["bad"],
  ]);
});

test("nothing goes when it isn't certain which builds are served", () => {
  const files = [...build("old", 99), ...build("live", 1)];
  const sort =
    (live: string, before: string | null, t = now) =>
    () =>
      sortBuilds(files, live, before, t);
  // no build in the page, one without files here, and two at once
  expect(sort("<html>", null)).toThrow("the live site names 0 of the 2");
  expect(sort(page("other"), null)).toThrow("the live site names 0");
  expect(sort(page("old") + page("live"), null)).toThrow("names 2");
  // the page from before the deploy couldn't be had
  expect(sort(page("live"), "")).toThrow("before this deploy names 0");
  expect(() => sortBuilds([], page("live"), null, now)).toThrow("names 0");
  expect(sort(page("live"), null, Number.NaN)).toThrow("time");
});

test("files with any other name are never touched", () => {
  const [ours] = build("old", 99, 1);
  const hash = "a".repeat(64);
  const foreign = [
    `incremental-cache/${hash}.cache`,
    `incremental-cache/${id("old")}/${hash}.json`,
    `incremental-cache/${id("old")}/${hash}.cache.bak`,
    `incremental-cache/${id("old")}/${"A".repeat(64)}.cache`,
    `incremental-cache/${id("old")}/x/${hash}.cache`,
    `incremental-cache/short/${hash}.cache`,
    `backup/incremental-cache/${id("old")}/${hash}.cache`,
    `incremental-cache/${id("old")}/${hash}.cache\n`,
  ].map((key) => ({ key, size: MB, at: 0 }));
  const { go } = sortBuilds(
    [...foreign, ours!, ...build("live", 1)],
    page("live"),
    null,
    now,
  );
  expect(go.flatMap((b) => b.keys)).toEqual([ours!.key]);
});

test("a clock that is behind, or a time that can't be read, keeps more, never less", () => {
  const files = [...build("old", 30), ...build("live", 1)];
  expect(names(files, page("live"), null)[1]).toEqual(["old"]);
  expect(names(files, page("live"), null, now - 48 * HOUR)[1]).toEqual([]);
  const unread = files.map((f) => ({ ...f, at: Number.NaN }));
  expect(names(unread, page("live"), null)[1]).toEqual([]);
});

test("the list is followed to its end, and one that is cut short is an error", async () => {
  const contents = (key: string) => [
    { key, size: 5, lastModified: "2026-12-28T11:00:00.000Z" },
  ];
  const asked: (string | undefined)[] = [];
  const files = await everyFile(async (after) => {
    asked.push(after);
    return after
      ? { isTruncated: false, contents: contents("b") }
      : {
          isTruncated: true,
          nextContinuationToken: "2",
          contents: contents("a"),
        };
  });
  expect(asked).toEqual([undefined, "2"]);
  expect(files.map((f) => [f.key, f.at])).toEqual([
    ["a", now - HOUR],
    ["b", now - HOUR],
  ]);
  expect(
    everyFile(async () => ({ isTruncated: true, contents: contents("a") })),
  ).rejects.toThrow("incomplete");
  // an answer that doesn't say whether there is more
  expect(everyFile(async () => ({}))).rejects.toThrow("incomplete");
});

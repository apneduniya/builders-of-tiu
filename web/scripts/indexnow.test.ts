import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KEY } from "./indexnow";
import { AGAIN, codeOf, news } from "./indexnow-news";

const now = (pages: Record<string, string | undefined>) =>
  new Map(Object.entries(pages));

test("the key is on the site, in a file of its own name", () => {
  const file = join(import.meta.dir, "../public", `${KEY}.txt`);
  expect(readFileSync(file, "utf8")).toBe(KEY);
});

test("the first time everything is new, and then nothing is", () => {
  const pages = now({ "/": "a", "/method/": undefined });
  const first = news({}, pages, 0);
  expect(first.fresh).toEqual(["/", "/method/"]);
  const again = news(first.told, pages, AGAIN * 2);
  expect([again.fresh, again.changed, again.gone]).toEqual([[], [], []]);
});

test("a page that keeps changing is reported once a week, and its last change isn't lost", () => {
  let { told } = news({}, now({ "/u/a/": "1" }), 0);
  const soon = news(told, now({ "/u/a/": "2" }), AGAIN - 1);
  expect(soon.changed).toEqual([]);
  told = soon.told;
  const due = news(told, now({ "/u/a/": "2" }), AGAIN);
  expect(due.changed).toEqual(["/u/a/"]);
  expect(news(due.told, now({ "/u/a/": "3" }), AGAIN + 1).changed).toEqual([]);
});

test("a page that left is reported once, and is new when it comes back", () => {
  const { told } = news({}, now({ "/": "a", "/u/a/": "1" }), 0);
  const left = news(told, now({ "/": "a" }), 1);
  expect(left.gone).toEqual(["/u/a/"]);
  expect(news(left.told, now({ "/": "a" }), 2).gone).toEqual([]);
  expect(news(left.told, now({ "/": "a", "/u/a/": "1" }), 2).fresh).toEqual([
    "/u/a/",
  ]);
});

test("a page nobody can compare right now isn't a changed one", () => {
  const { told } = news({}, now({ "/": "a" }), 0);
  expect(news(told, now({ "/": undefined }), AGAIN).changed).toEqual([]);
});

test("a project's page goes with its maker's", () => {
  const kept = { pages: { a: "1" }, shared: { "/": "2" } };
  expect(codeOf("/u/a/", kept)).toBe("1");
  expect(codeOf("/u/a/p/b/", kept)).toBe("1");
  expect(codeOf("/", kept)).toBe("2");
  expect(codeOf("/method/", kept)).toBeUndefined();
});

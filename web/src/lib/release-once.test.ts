import { beforeEach, expect, mock, test } from "bun:test";

// Next bundles release.ts once for pages and once for routes, and both run in one Worker.
mock.module("server-only", () => ({}));
const context = Symbol.for("__cloudflare-context__");
const had = (globalThis as Record<symbol, unknown>)[context];
let asked: string[] = [];
let live = "one";
let broken = false;
const DATA = {
  get: async (key: string) => {
    asked.push(key);
    if (key === "current.json")
      return { json: async () => ({ version: live }) };
    if (broken) throw new Error("no answer");
    return { json: async () => ({ version: key, snapshot: { schema: 2 } }) };
  },
};
const copy = (n: number) =>
  import(`./release?copy=${n}`) as Promise<typeof import("./release")>;
const [pages, routes] = await Promise.all([copy(1), copy(2)]);

/** Reads the live release as the Worker does. */
async function read(from: typeof pages) {
  Object.assign(globalThis, { [context]: { env: { DATA, DB: {} } } });
  try {
    return await from.latest();
  } finally {
    Object.assign(globalThis, { [context]: had });
  }
}
const files = () => asked.filter((k) => k.startsWith("releases/"));

beforeEach(() => {
  asked = [];
  broken = false;
});

test("pages and routes share one copy of the release, and a new one takes its place", async () => {
  expect(pages).not.toBe(routes);
  live = "one";
  expect(await read(pages)).toBe(await read(routes));
  live = "two";
  expect(await read(routes)).toBe(await read(pages));
  expect(files()).toEqual(["releases/one.json", "releases/two.json"]);
});

test("a read that failed is tried again, by either", async () => {
  live = "three";
  broken = true;
  await expect(read(pages)).rejects.toThrow("no answer");
  broken = false;
  expect((await read(routes)).version).toBe("releases/three.json");
  expect(files()).toHaveLength(2);
});

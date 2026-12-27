import { expect, test } from "bun:test";
import { askFirst } from "./browser-copy";

const rule = (cacheControl: string, status = 200) =>
  askFirst(
    new Response(status === 304 ? null : "page", {
      status,
      headers: { "cache-control": cacheControl, etag: '"a"' },
    }),
  );

test("what Next says to a CDN never reaches a browser", async () => {
  for (const next of [
    "s-maxage=31536000",
    "s-maxage=31536000, stale-while-revalidate=2592000",
  ]) {
    const res = rule(next);
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate",
    );
    expect(res.headers.get("etag")).toBe('"a"');
    expect(await res.text()).toBe("page");
  }
});

test("a short 'nothing changed' carries the new rule to the copy it is about", () => {
  const res = rule("s-maxage=31536000, stale-while-revalidate=2592000", 304);
  expect(res.status).toBe(304);
  expect(res.headers.get("cache-control")).not.toContain("stale");
});

test("a rule meant for browsers stays", () => {
  for (const own of [
    "public, max-age=86400, s-maxage=600, stale-while-revalidate=604800",
    "public, max-age=31536000, immutable",
    "private, no-store",
  ])
    expect(rule(own).headers.get("cache-control")).toBe(own);
});

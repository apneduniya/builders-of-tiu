import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forwardHeaders, isConfigPath, isEventPath } from "./posthog";
import { countVisit, isBot, istDay, profileId } from "./visits";

/** Enough of D1 over SQLite for these statements, on the real migration. */
function d1() {
  const db = new Database(":memory:");
  db.run(
    readFileSync(
      join(import.meta.dir, "../migrations/0004_visits.sql"),
      "utf8",
    ),
  );
  const prepare = (sql: string) => ({
    bind: (...v: (string | number)[]) => ({
      first: async () => db.query(sql).get(...v),
      run: async () => db.query(sql).run(...v),
    }),
  });
  return { db, d1: { prepare } as unknown as D1Database };
}

describe("visits", () => {
  test("every view counts, each visitor once per page and day", async () => {
    const { db, d1: d } = d1();
    await countVisit(d, "2026-12-23", "*", "a");
    await countVisit(d, "2026-12-23", "*", "a");
    await countVisit(d, "2026-12-23", "*", "b");
    await countVisit(d, "2026-12-23", "u/x", "a");
    await countVisit(d, "2026-12-24", "*", "a");
    expect(db.query("SELECT * FROM visits ORDER BY day, page").all()).toEqual([
      { day: "2026-12-23", page: "*", views: 3, visitors: 2 },
      { day: "2026-12-23", page: "u/x", views: 1, visitors: 1 },
      { day: "2026-12-24", page: "*", views: 1, visitors: 1 },
    ]);
  });
  test("the day turns at midnight in India", () => {
    expect(istDay(Date.parse("2026-12-23T18:29:00Z"))).toBe("2026-12-23");
    expect(istDay(Date.parse("2026-12-23T18:30:00Z"))).toBe("2026-12-24");
  });
  test("only profile pages name a profile", () => {
    expect(profileId("/u/alice/")).toBe("alice");
    expect(profileId("/u/alice")).toBe("alice");
    expect(profileId("/u/alice/e/1/")).toBeNull();
    expect(profileId("/")).toBeNull();
    expect(profileId("/u/%/")).toBeNull();
  });
  test("crawlers and link previews are left out, in-app browsers count", () => {
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("WhatsApp/2.23.20.0")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(
      isBot(
        "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
    expect(
      isBot(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/22A Instagram 350.0",
      ),
    ).toBe(false);
  });
});

describe("PostHog pass-through", () => {
  test("event endpoints only", () => {
    for (const p of ["/e/", "/i/v0/e/", "/batch/", "/s/"])
      expect(isEventPath(p)).toBe(true);
    for (const p of ["/", "/api/projects/", "/e/../api", "//evil.example/e/"])
      expect(isEventPath(p)).toBe(false);
  });
  test("only the public settings can be read", () => {
    expect(isConfigPath("/array/phc_abc123/config")).toBe(true);
    for (const p of [
      "/array/phc_abc123/config.js",
      "/array/../api/projects/config",
      "/array/x/config",
      "/e/",
    ])
      expect(isConfigPath(p)).toBe(false);
  });
  test("cookies and authorization never leave", () => {
    const h = forwardHeaders(
      new Headers({
        cookie: "s=secret",
        authorization: "Bearer x",
        "content-type": "text/plain",
        "cf-connecting-ip": "203.0.113.9",
      }),
    );
    expect(h.get("cookie")).toBeNull();
    expect(h.get("authorization")).toBeNull();
    expect(h.get("x-forwarded-for")).toBe("203.0.113.9");
  });
});

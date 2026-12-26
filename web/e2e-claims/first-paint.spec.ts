import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Release } from "../src/lib/release";

// The Worker finishes each page so it draws at once (docs/adr/0016-first-paint.md). That the pages then look and work the
// same is what e2e/ checks, on a server that does the same; here: that the Worker does it, to pages of every kind.
const { people } = JSON.parse(
  readFileSync(".fixture/snapshot.json", "utf8"),
) as Release["snapshot"];

test("the Worker's pages carry their CSS, and their scripts still start @phone", async ({
  context,
}) => {
  // one drawn while the site was built, one drawn now, and one that isn't there
  for (const [path, status] of [
    ["./", 200],
    [`./u/${people[5]!.id}/`, 200],
    ["./no-such-page/", 404],
  ] as const) {
    // a tab each: one page's late requests aren't the next one's
    const page = await context.newPage();
    const asked: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "stylesheet")
        asked.push(new URL(r.url()).pathname);
    });
    const res = await page.goto(path);
    expect(res!.status()).toBe(status);
    const html = await res!.text();
    expect(html).toContain("<style>");
    expect(html).not.toMatch(/<link rel="stylesheet"(?![^>]* disabled)/);
    // the one that may stay is for browsers too old to know modules
    expect(html).not.toMatch(/<script src="[^"]+"(?![^>]* noModule)/);
    await page.getByRole("button", { name: "Find a student" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    // Next fetches ahead for the pages behind the links; what this page carries is never fetched
    const carried = [
      ...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g),
    ].map((m) => m[1]!);
    expect(carried.length).toBeGreaterThan(3);
    expect(asked.filter((href) => carried.includes(href))).toEqual([]);
    await page.close();
  }
});

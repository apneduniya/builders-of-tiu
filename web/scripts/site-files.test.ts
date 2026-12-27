import { expect, test } from "bun:test";
import { shared, siteFiles } from "./site-files";

test("what the site's code runs from the pipeline counts, and what it only takes types from doesn't", () => {
  const files = shared();
  expect(files).toContain("pipeline/src/submitted.ts");
  expect(files).toContain("pipeline/src/claims-shared.ts");
  expect(files).toContain("pipeline/src/pii.ts"); // imported by path, from server/
  expect(files).not.toContain("pipeline/src/feed.ts"); // types only
  expect(files).not.toContain("pipeline/src/safe-links.ts"); // only release.ts, which the watcher runs
});

test("a change that can't reach a build asks for none", () => {
  expect(
    siteFiles([
      "pipeline/src/watch.ts",
      "pipeline/src/link.ts",
      "pipeline/test/score.test.ts",
      "web/e2e/site.spec.ts",
      "web/src/lib/profile.test.ts",
      "web/scripts/release.ts",
      "web/scripts/ready-order.ts",
      "docs/PRD.md",
      "",
    ]),
  ).toEqual([]);
});

test("anything else in web/ does, and the rules /method shows", () => {
  const all = [
    "web/src/app/page.tsx",
    "web/package.json",
    "web/bun.lock",
    "web/migrations/0001_claims.sql",
    "web/public/icon.svg",
    "web/wrangler.site.jsonc",
    "web/something-new.txt",
    "pipeline/src/claims-shared.ts",
    "docs/SCORING.md",
  ];
  expect(siteFiles(all)).toEqual(all);
});

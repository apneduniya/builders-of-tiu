import { expect, test } from "bun:test";
import type { FeedEvent } from "@pipeline/feed";
import { itemOf } from "./feed-item";
import type { Listing } from "./listings";
import type { Person } from "./types";

test("a name typed in capitals reads in the feed as it does on the board", () => {
  const named = (name: string) =>
    itemOf({ kind: "claimed" } as FeedEvent, { name } as Person).name;
  expect(named("ASHA ROY")).toBe("Asha Roy");
  expect(named("Asha ROY")).toBe("Asha ROY");
});

test("work on a project with a page leads there; a pull request, or a project without one, doesn't", () => {
  const page = (e: Partial<FeedEvent>) =>
    itemOf(e as FeedEvent, { name: "Asha Roy" } as Person, [
      {
        full: "Asha/Snip",
        page: "/u/asha/p/snip",
      } as Partial<Listing> as Listing,
    ]).page;
  expect(page({ kind: "shipped", repo: "asha/snip" })).toBe("/u/asha/p/snip");
  expect(page({ kind: "pr", repo: "asha/snip" })).toBeUndefined();
  expect(page({ kind: "started", repo: "asha/other" })).toBeUndefined();
});

import { expect, test } from "bun:test";
import type { FeedEvent } from "@pipeline/feed";
import { itemOf } from "./feed-item";
import type { Person } from "./types";

test("a name typed in capitals reads in the feed as it does on the board", () => {
  const named = (name: string) =>
    itemOf({ kind: "claimed" } as FeedEvent, { name } as Person).name;
  expect(named("ASHA ROY")).toBe("Asha Roy");
  expect(named("Asha ROY")).toBe("Asha ROY");
});

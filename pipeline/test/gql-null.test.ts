import { afterEach, expect, test } from "bun:test";
import { gql } from "../src/sources/github";

const real = globalThis.fetch;
const realTimeout = globalThis.setTimeout;
afterEach(() => {
  globalThis.fetch = real;
  globalThis.setTimeout = realTimeout;
});

// 24 Dec 2026: GitHub answered a slow account with "null" and the student who had just joined was left off the board
test("an empty or broken reply from GitHub is asked again", async () => {
  process.env.GITHUB_TOKEN = "test";
  globalThis.setTimeout = ((f: () => void) => realTimeout(f, 0)) as typeof setTimeout; // no real waiting between tries
  const replies = ["null", '{"data":{"us', '{"data":{"ok":1}}'];
  globalThis.fetch = (async () => new Response(replies.shift())) as unknown as typeof fetch;
  expect(await gql<{ ok: number }>("query{ok}", {})).toEqual({ ok: 1 });
  expect(replies).toEqual([]);
});

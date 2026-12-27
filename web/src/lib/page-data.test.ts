import { afterEach, beforeEach, expect, test } from "bun:test";
import { askPage, handOver } from "./page-data";

const g = globalThis as unknown as Record<string, unknown>;
const was = { fetch: g.fetch, window: g.window, location: g.location };
const RSC = { "content-type": "text/x-component" };
/** what went to the network, and what it says */
let sent: string[] = [];
let answer: () => Response | Promise<Response>;

beforeEach(() => {
  sent = [];
  answer = () => new Response("0:the page", { headers: RSC });
  g.window = globalThis;
  g.location = new URL("https://site.test/leetcode/?show=everyone");
  g.fetch = async (input: RequestInfo | URL) => {
    sent.push(String(input));
    return answer();
  };
});
afterEach(() => {
  Object.assign(g, was);
});

/** Next's own requests: the page again, and a link being made ready. */
const refresh = (path = "/leetcode/") =>
  fetch(new URL(`${path}?show=everyone&_rsc=x`, "https://site.test"), {
    headers: { rsc: "1", "next-router-state-tree": "tree" },
  });
const link = () =>
  fetch(new URL("https://site.test/leetcode/?_rsc=y"), {
    headers: {
      rsc: "1",
      "next-router-prefetch": "1",
      "next-router-segment-prefetch": "/_tree",
    },
  });

test("the page is downloaded once: Next gets what the tab already has", async () => {
  handOver(await askPage());
  expect(sent).toEqual(["/leetcode/?_rsc"]);
  expect(await (await refresh()).text()).toBe("0:the page");
  expect(sent).toHaveLength(1);
  await refresh(); // the next one is a new question
  expect(sent).toHaveLength(2);
});

test("only the page's own refresh is answered; everything else goes out as before", async () => {
  handOver(await askPage());
  await link();
  await refresh("/activity/");
  await fetch("/feed-keys.json");
  expect(sent).toHaveLength(4);
  expect(await (await refresh()).text()).toBe("0:the page");
  expect(sent).toHaveLength(4);
});

test("whoever wraps fetch in the meantime stays", async () => {
  handOver(await askPage());
  const under = g.fetch as typeof fetch;
  const theirs = (...a: Parameters<typeof fetch>) => under(...a);
  g.fetch = theirs;
  await refresh();
  expect(g.fetch).toBe(theirs);
  await refresh();
  expect(sent).toHaveLength(2);
});

test("a page that doesn't arrive whole is no page", async () => {
  const cut = new ReadableStream({
    start: (c) => c.enqueue(new TextEncoder().encode("0:half")),
    pull: (c) => c.error(new Error("the line was cut")),
  });
  for (const bad of [
    () => new Response(cut, { headers: RSC }),
    () => new Response("down", { status: 503, headers: RSC }),
    () => new Response("<html>", { headers: { "content-type": "text/html" } }),
    () => Promise.reject(new TypeError("Failed to fetch")),
  ]) {
    answer = bad;
    await expect(askPage()).rejects.toThrow();
  }
});

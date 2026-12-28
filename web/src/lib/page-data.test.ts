import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { askPage, handOver } from "./page-data";

const g = globalThis as unknown as Record<string, unknown>;
const was = { fetch: g.fetch, window: g.window, location: g.location };
const RSC = { "content-type": "text/x-component" };
/** what went to the network, and what it says */
let sent: string[] = [];
let answer: () => Response | Promise<Response>;
const network = async (input: RequestInfo | URL) => {
  sent.push(String(input));
  return answer();
};

beforeEach(() => {
  jest.useFakeTimers();
  sent = [];
  answer = () => new Response("0:the page", { headers: RSC });
  g.window = globalThis;
  g.location = new URL("https://site.test/leetcode/?show=everyone");
  g.fetch = network;
});
afterEach(() => {
  jest.runAllTimers(); // no stand-in goes over to the next test
  jest.useRealTimers();
  Object.assign(g, was);
});

// what Next 16.5 sends, as a browser showed it
const WHOLE =
  '["",{"children":["__PAGE__",{},null,null,512]},null,"refetch",528]';
const LINK =
  '["",{"children":["__PAGE__",{},null,"refetch",512]},null,null,528]';
const next = (tree: string, headers = {}) => ({
  headers: {
    rsc: "1",
    "next-router-state-tree": encodeURIComponent(tree),
    ...headers,
  },
});
const at = (path: string) => new URL(`${path}_rsc=x`, "https://site.test");
/** Next refreshing the page */
const refresh = async () =>
  (await fetch(at("/leetcode/?show=everyone&"), next(WHOLE))).text();

test("the page is downloaded once: Next gets what the tab already has", async () => {
  handOver(await askPage());
  expect(sent).toEqual(["/leetcode/?_rsc"]);
  expect(await refresh()).toBe("0:the page");
  expect(sent).toHaveLength(1);
  expect(g.fetch).toBe(network);
  await refresh(); // the next one is a new question
  expect(sent).toHaveLength(2);
});

test("only a refresh of this page is answered; everything else goes out as before", async () => {
  handOver(await askPage());
  answer = () => new Response("0:network", { headers: RSC });
  const here = at("/leetcode/?");
  const others: [string, URL | string, RequestInit?][] = [
    ["a link to this page", here, next(LINK)],
    ["a link made ready", here, next(WHOLE, { "next-router-prefetch": "1" })],
    ["a header we don't know", here, next(WHOLE, { "next-url": "/" })],
    ["no tree", here, { headers: { rsc: "1" } }],
    ["a tree that can't be read", here, next("[")],
    ["another page", at("/activity/?"), next(WHOLE)],
    ["another site", new URL("https://else.test/leetcode/"), next(WHOLE)],
    ["the tab asking for itself", "/leetcode/?_rsc", { headers: { RSC: "1" } }],
    ["a list", "/feed-keys.json"],
  ];
  for (const [what, url, init] of others)
    expect(await (await fetch(url, init)).text(), what).toBe("0:network");
  expect(sent).toHaveLength(1 + others.length);
  expect(await refresh()).toBe("0:the page"); // and it was still there for the refresh
});

test("a refresh that never asks leaves nothing behind: an old page is never given later", async () => {
  handOver(await askPage());
  jest.advanceTimersByTime(1_000);
  expect(g.fetch).toBe(network);
  answer = () => new Response("0:a newer page", { headers: RSC });
  expect(await refresh()).toBe("0:a newer page");
});

test("a page is given only where it is from", async () => {
  handOver(await askPage());
  g.location = new URL("https://site.test/activity/"); // Back, before Next has drawn it
  answer = () => new Response("0:network", { headers: RSC });
  expect(await refresh()).toBe("0:network");
  const activity = await fetch(at("/activity/?"), next(WHOLE));
  expect(await activity.text()).toBe("0:network");
});

test("a second page takes the place of the first", async () => {
  handOver(await askPage());
  answer = () => new Response("0:the second", { headers: RSC });
  handOver(await askPage());
  expect(await refresh()).toBe("0:the second");
  expect(g.fetch).toBe(network);
});

test("whoever wraps fetch in the meantime stays, and gets the network from then on", async () => {
  handOver(await askPage());
  const under = g.fetch as typeof fetch;
  const theirs = (...a: Parameters<typeof fetch>) => under(...a);
  g.fetch = theirs;
  jest.advanceTimersByTime(1_000);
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

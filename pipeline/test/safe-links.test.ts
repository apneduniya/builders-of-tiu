import { expect, test } from "bun:test";
import type { FeedEvent } from "../src/feed";
import type { Project } from "../src/projects";
import { check, flagged, linksOf, withoutUnsafe } from "../src/safe-links";
import type { Snapshot } from "../src/schema";
import type { Entry } from "../src/submitted";

const project = (p: Partial<Project>): Project => ({ stack: [], shot: null, shotOf: null, live: null, demo: null, checkedAt: 1, ...p });
const data = () => ({
  snapshot: {
    people: [
      { id: "a", website: "https://bad.example/", gh: { score: 50, repos: [{ name: "x", homepage: "https://bad.example/x" }] } },
      { id: "b", website: "https://good.example/", gh: null },
    ],
  } as unknown as Snapshot,
  feed: { events: [{ id: "1", kind: "shipped", live: "https://bad.example/x", icon: "i.png" }, { id: "2", kind: "shipped", live: "https://good.example/", icon: "g.png" }] as unknown as FeedEvent[] },
  projects: {
    "a/x": project({ live: "https://bad.example/x", shot: "x.webp", shotOf: "site" }),
    "a/site": project({ live: "https://by-hand.example/p", shot: "site.webp", shotOf: "site" }),
    "a/Netflix-clone": project({ live: "https://good.example/n", shot: "n.webp", shotOf: "site" }),
    "a/netflix-eda": project({ shot: "eda.webp", shotOf: "readme" }),
    "b/fine": project({ live: "https://good.example/", shot: "f.webp", shotOf: "site" }),
  },
});
const unsafe = { urls: ["https://bad.example/", "https://bad.example/x"], hosts: ["by-hand.example"] };

test("flagged links and the pictures of those sites are left out, and scores stay", () => {
  const out = withoutUnsafe(data(), unsafe);
  expect(JSON.stringify(out)).not.toContain("bad.example");
  expect(JSON.stringify(out)).not.toContain("by-hand.example");
  expect(out.snapshot.people[0]!.gh!.score).toBe(50);
  expect(out.snapshot.people[1]!.website).toBe("https://good.example/");
  expect(out.feed.events.map((e) => [e.kind, e.icon])).toEqual([["started", null], ["shipped", "g.png"]]);
  expect(out.projects["a/x"]!.shot).toBeNull();
  expect(out.projects["a/site"]!.shot).toBeNull();
  expect(out.projects["b/fine"]).toEqual(data().projects["b/fine"]);
});

test("a brand copy loses its screenshot but keeps its link; a README's chart about the brand stays", () => {
  const { projects } = withoutUnsafe(data(), { urls: [], hosts: [] });
  expect(projects["a/Netflix-clone"]).toMatchObject({ shot: null, live: "https://good.example/n" });
  expect(projects["a/netflix-eda"]!.shot).toBe("eda.webp");
});

test("every outside link is asked about, once", () => {
  const all = data();
  all.snapshot.people[0]!.gh!.repos[0]!.homepage = "https://repo.example/";
  all.projects["b/fine"]!.demo = "https://demo.example/";
  all.feed.events[0]!.live = "https://feed.example/";
  const archive = [{ id: "3", kind: "shipped", live: "https://old.example/" }] as unknown as FeedEvent[];
  const added = [{ repo: "a/new", live: "https://added.example/" }] as unknown as Entry[];
  const hosts = linksOf({ ...all, feed: { ...all.feed, archive }, added }).map((u) => new URL(u).hostname.replace(".example", ""));
  expect(hosts.sort()).toEqual(["added", "bad", "bad", "by-hand", "demo", "feed", "good", "good", "old", "repo"]);
});

test("asks in parts of 500, and an answer that isn't one is an error, not a pass", async () => {
  const urls = Array.from({ length: 501 }, (_, i) => `https://s${i}.example/`);
  const sizes: number[] = [];
  const google = (async (_: string, init: RequestInit) => {
    const asked = JSON.parse(String(init.body)).threatInfo.threatEntries as { url: string }[];
    sizes.push(asked.length);
    return Response.json(asked.length === 1 ? { matches: [{ threat: asked[0] }] } : {});
  }) as unknown as typeof fetch;
  expect(await flagged(urls, "k", google)).toEqual(["https://s500.example/"]);
  expect(sizes).toEqual([500, 1]);
  expect(flagged(urls, "k", (async () => new Response("", { status: 429 })) as unknown as typeof fetch)).rejects.toThrow("429");
});

test("asks again after half an hour, and a cleared link comes back", async () => {
  const now = 10_000_000;
  const was = { hosts: [], urls: ["old", "recent"], asked: { old: now - 31 * 60_000, recent: now - 60_000 } };
  const asked: string[] = [];
  const out = await check(["old", "recent", "new"], was, now, async (u) => { asked.push(...u); return ["new"]; });
  expect(asked).toEqual(["old", "new"]);
  expect(out.urls).toEqual(["recent", "new"]);
});

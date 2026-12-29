import { afterAll, beforeAll, expect, test } from "bun:test";
import { track, trackWith } from "./track";

const had = globalThis.sessionStorage;
const kept = new Map<string, string>();
beforeAll(() => {
  globalThis.sessionStorage = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  } as unknown as Storage;
});
afterAll(() => {
  globalThis.sessionStorage = had;
});

test("what happens before PostHog runs waits in the tab and goes once, with its own time; the rest goes at once", async () => {
  const start = Date.now();
  track("joined");
  track("run finished", { day: 4 });
  expect(kept.size).toBe(1);
  await Bun.sleep(5);
  const sent: [string, object, Date][] = [];
  const later = Date.now();
  trackWith((...m) => void sent.push(m));
  expect(sent.map(([n, f]) => [n, f])).toEqual([
    ["joined", {}],
    ["run finished", { day: 4 }],
  ]);
  expect(sent[0]![2].getTime()).toBeGreaterThanOrEqual(start);
  expect(sent[0]![2].getTime()).toBeLessThan(later);
  expect(kept.size).toBe(0);
  track("unclaimed");
  expect(sent).toHaveLength(3);
});

test("a PostHog that breaks doesn't break the save it is told about", () => {
  trackWith(() => {
    throw new Error("broken");
  });
  expect(() => track("joined")).not.toThrow();
});

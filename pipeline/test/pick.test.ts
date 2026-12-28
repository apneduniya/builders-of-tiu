import { expect, test } from "bun:test";
import { candidates, markOf, pickMessage, verdict } from "../src/pick";
import type { Project } from "../src/projects";

const say = (o: object) => verdict(JSON.stringify({ why: "fits", kind: "tools", does: "Merges PDF files into one.", ...o }));

test("the model's answer is held to our rules", () => {
  expect(say({})).toEqual({ why: "fits", intro: { kind: "tools", does: "Merges PDF files into one" } });
  expect(say({ why: "portfolio" })).toEqual({ why: "portfolio", intro: null });
  for (const bad of [{ kind: "admin" }, { why: "yes" }, { does: "x" }, { does: "y".repeat(51) }, { does: "Write to me@example.com" }, { does: "See https://evil.example" }, { does: "<b>Hello there</b>" }]) expect(() => say(bad)).toThrow();
  expect(() => verdict("Sure!")).toThrow();
});

test("only what runs, has its own page pictured, is described, and has no word from its maker", () => {
  const p = { live: "https://a.example.com", shot: "a.webp", shotOf: "site" } as Project;
  const repo = { name: "app", description: "An app" };
  const people = (o: object = {}, r: object = {}) => [{ github: "riya", gh: { repos: [{ ...repo, ...r }] }, ...o }] as never;
  const n = (ps: never, x: object = {}, added: never[] = []) => candidates(ps, { "riya/app": { ...p, ...x } }, added).length;
  expect(n(people())).toBe(1);
  expect(n(people({ elsewhere: true }))).toBe(0);
  expect(n(people(), { live: null })).toBe(0);
  expect(n(people(), { shotOf: "readme" })).toBe(0);
  expect(n(people({}, { description: null }))).toBe(0);
  expect(n(people({}, { description: null }), { about: "An app." })).toBe(1);
  expect(n(people(), {}, [{ repo: "Riya/App", person: "riya", off: true }] as never)).toBe(0);
});

test("read again only when its address or words change", () => {
  const c = { live: "https://a.example.com", description: "An app", about: null };
  expect(markOf({ ...c })).toBe(markOf(c));
  expect(markOf({ ...c, live: "https://b.example.com" })).not.toBe(markOf(c));
  expect(markOf({ ...c, description: "Another app" })).not.toBe(markOf(c));
  expect(markOf({ ...c, about: "More." })).not.toBe(markOf(c));
});

test("Adarsh hears of them, briefly", () => {
  const f = (i: number) => ({ key: `riya/${i}`, live: "https://a.example.com", intro: { kind: "tools" as const, does: "Does a thing" } });
  expect(pickMessage([])).toBeNull();
  expect(pickMessage([f(1)])).toContain("a project added");
  expect(pickMessage(Array.from({ length: 12 }, (_, i) => f(i)))).toContain("and 2 more");
});

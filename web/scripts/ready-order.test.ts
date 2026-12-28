import { expect, test } from "bun:test";
import { type Done, order, projectsIn } from "./ready-order";

const MINUTE = 60_000;
const everyone = Array.from({ length: 10 }, (_, i) => `p${i}`);
const wanted = new Set(["p0", "p1", "p2"]);
const rest = everyone.filter((id) => !wanted.has(id));
const pages = Object.fromEntries(everyone.map((id) => [id, "a"]));

/** The runs of ready.ts one after another: each opens whoever it is told to. */
function runs() {
  let kept: Done | null = null;
  return (
    minute: number,
    now: Partial<Parameters<typeof order>[1]> = {},
  ): string[] => {
    const all = { build: "one", pages, wanted, at: minute * MINUTE, ...now };
    const { todo, done } = order(kept, { of: `${all.build} frame`, ...all });
    for (const id of todo) done.pages[id] = all.pages[id]!;
    kept = JSON.parse(JSON.stringify(done)); // as the file keeps it
    return todo;
  };
}

test("after a deploy: who people open at once, the rest when it has stayed", () => {
  const run = runs();
  expect(run(0)).toEqual([...wanted]);
  expect(run(5, { wanted: null })).toEqual([]); // the list is only asked for once
  expect(run(16, { wanted: null })).toEqual(rest);
  expect(run(18, { wanted: null })).toEqual([]);
});

test("a deploy that is soon replaced draws only who people open", () => {
  const run = runs();
  let draws = 0;
  for (let minute = 0; minute < 60; minute += 2)
    draws += run(minute, { build: minute < 10 ? "one" : "two" }).length;
  expect(draws).toBe(wanted.size + everyone.length); // not everyone twice
});

test("someone a release changed never waits", () => {
  const run = runs();
  run(0);
  const changed = { ...pages, p8: "b", new: "a" };
  expect(run(4, { pages: changed })).toEqual(["p8", "new"]);
  expect(run(6, { pages: { ...changed, p8: "a" } })).toEqual(["p8"]); // and back again
  expect(run(16, { pages: { ...changed, p8: "a" } })).toEqual(
    rest.filter((id) => id !== "p8"),
  );
});

test("a new star draws everyone again, and doesn't make them wait longer", () => {
  const run = runs();
  run(0);
  expect(run(10, { of: "one star" })).toEqual([...wanted]);
  expect(run(16, { of: "one star" })).toEqual(rest);
  expect(run(90, { of: "one more" })).toEqual(everyone);
});

test("without a list everyone is opened at once", () => {
  expect(runs()(0, { wanted: null })).toEqual(everyone);
});

test("a file from before there was a wait: what is left is opened at once", () => {
  const { todo, done } = order(
    { of: "one frame", pages: { p0: "a", p5: "a" } },
    { of: "one frame", build: "one", pages, wanted: null, at: 0 },
  );
  expect(todo).toEqual(everyone.filter((id) => id !== "p0" && id !== "p5"));
  expect(done.pages).toEqual({ p0: "a", p5: "a" });
});

test("a project's page is found in the gallery under whose it is, once, and nothing else is", () => {
  const gallery = `<a href="/u/ann/">Ann</a><a href="/u/ann/p/one/">One</a><a href="/u/ann/p/one/">One</a>
    <a href="/u/ann/p/two.js/">Two</a><a href="/u/bob-1/p/one/">One</a><a href="/projects/new/">Add</a>`;
  expect([...projectsIn(gallery)]).toEqual([
    ["ann", ["/u/ann/p/one/", "/u/ann/p/two.js/"]],
    ["bob-1", ["/u/bob-1/p/one/"]],
  ]);
  expect(projectsIn("").size).toBe(0);
});

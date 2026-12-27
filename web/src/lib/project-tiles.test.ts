import { expect, test } from "bun:test";
import { moreLike, type Tile } from "./project-tiles";

const tile = (id: string, name: string, kind: Tile["kind"]) =>
  ({ page: `/u/${id}/p/${name}`, name, kind, by: { id } }) as Tile;

test("after a project: its maker's others, then the same thing, then the rest, never itself", () => {
  const all = [
    tile("a", "one", "tools"),
    tile("b", "two", "health"),
    tile("c", "three", "fun"),
    tile("a", "four", "money"),
    tile("d", "five", "fun"),
  ];
  const names = (p: string, n?: number) =>
    moreLike(p, all, n).map((t) => t.name);
  expect(names("/u/a/p/one", 4)).toEqual(["four", "two", "three", "five"]);
  expect(names("/u/c/p/three")).toEqual(["five", "one", "two"]);
});

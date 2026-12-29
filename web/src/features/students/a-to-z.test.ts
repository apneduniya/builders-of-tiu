import { expect, test } from "bun:test";
import { aToZ } from "./a-to-z";

const p = (name: string, id = name) => ({
  id,
  name,
  claimed: false,
  github: id,
});

test("files people under their first letter, others last", () => {
  const groups = aToZ([
    p("riya"),
    p("42dev"),
    p("Arjun", "1"),
    p("Aditi", "2"),
    p("_sam"),
    p("𝘙ohan"),
    p("Élan"),
  ]);
  expect(groups.map((g) => [g.letter, g.students.map((s) => s.name)])).toEqual([
    ["A", ["Aditi", "Arjun"]],
    ["E", ["Élan"]],
    ["R", ["riya", "𝘙ohan"]],
    ["S", ["_sam"]],
    ["#", ["42dev"]],
  ]);
  expect(groups.at(-1)?.id).toBe("other");
});

test("two people with one name show their GitHub names", () => {
  const [g] = aToZ([
    p("Sneha Roy", "sneha-r"),
    p("sneha roy", "sroy"),
    p("Sneha Das", "sdas"),
  ]);
  expect(g?.students.map((s) => s.handle)).toEqual([null, "sneha-r", "sroy"]);
});

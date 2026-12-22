import { expect, test } from "bun:test";
import { facts } from "./facts";
import type { Person } from "./types";

const who = (projects: number, outsidePRs: number, activeWeeks: number) =>
  ({
    gh: { stats: { projects, outsidePRs, activeWeeks } },
    lc: null,
  }) as unknown as Person;

test("says what someone did, one line each, with the right plural", () => {
  expect(facts(who(2, 1, 46)).map((f) => `${f.n} ${f.text}`)).toEqual([
    "2 projects built",
    "1 contribution to other people's projects",
    "46 of 52 weeks active this year",
  ]);
});

test("never lists a zero, and copes with no GitHub", () => {
  expect(facts(who(0, 0, 3))).toHaveLength(1);
  expect(facts(who(0, 0, 0))).toEqual([]);
  expect(facts({ gh: null, lc: null } as unknown as Person)).toEqual([]);
});

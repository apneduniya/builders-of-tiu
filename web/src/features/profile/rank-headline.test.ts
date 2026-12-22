import { expect, test } from "bun:test";
import { rankHeadline } from "./rank-headline";

const at = (label: string, rank: number) => ({ label, value: -rank });
const say = (...a: Parameters<typeof rankHeadline>) => {
  const { lead, word, rest } = rankHeadline(...a);
  return lead + word + rest;
};
const today = { back: false, now: true };

test("today's rank leads, then the places moved", () => {
  expect(say(at("21 Nov", 10), at("22 Dec", 7), today)).toBe(
    "#7 now, up 3 places since 21 Nov.",
  );
  expect(say(at("21 Nov", 54), at("22 Dec", 55), today)).toBe(
    "#55 now, down 1 place since 21 Nov.",
  );
  expect(say(at("21 Nov", 7), at("22 Dec", 7), today)).toBe(
    "#7 now, the same as on 21 Nov.",
  );
});

test("a day someone points at is named", () => {
  expect(
    say(at("21 Nov", 10), at("14 Dec", 5), { back: false, now: false }),
  ).toBe("#5 on 14 Dec, up 5 places since 21 Nov.");
});

test("a day before the starting point is compared the other way round", () => {
  expect(
    say(at("14 Dec", 5), at("21 Nov", 10), { back: true, now: false }),
  ).toBe("#10 on 21 Nov, 5 places lower than on 14 Dec.");
});

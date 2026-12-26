import { expect, test } from "bun:test";
import { rankHeadline } from "./rank-headline";

const at = (label: string, rank: number) => ({ label, rank });

test("today's rank leads, then the places moved", () => {
  expect(rankHeadline(at("21 Nov", 10), at("22 Dec", 7), true)).toBe(
    "#7 now, up 3 places since 21 Nov.",
  );
  expect(rankHeadline(at("21 Nov", 54), at("22 Dec", 55), true)).toBe(
    "#55 now, down 1 place since 21 Nov.",
  );
  expect(rankHeadline(at("21 Nov", 7), at("22 Dec", 7), true)).toBe(
    "#7 now, the same as on 21 Nov.",
  );
});

test("a day someone points at is named", () => {
  expect(rankHeadline(at("21 Nov", 10), at("14 Dec", 5), false)).toBe(
    "#5 on 14 Dec, up 5 places since 21 Nov.",
  );
  const first = at("21 Nov", 10);
  expect(rankHeadline(first, first, false)).toBe("#10 on 21 Nov.");
});

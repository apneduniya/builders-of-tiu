import { expect, test } from "bun:test";
import { updatedLabel } from "./updates";

const at = (s: string) => Date.parse(`2026-12-${s}:00+05:30`);

test("the date and the clock are India's", () => {
  expect(updatedLabel(at("24T07:15"))).toBe("24 Dec, 7:15 am");
  expect(updatedLabel(at("24T12:00"))).toBe("24 Dec, 12:00 pm");
  expect(updatedLabel(at("25T00:05"))).toBe("25 Dec, 12:05 am"); // still the 24th in UTC
});

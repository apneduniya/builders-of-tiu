import { expect, test } from "bun:test";
import { clock, nextUpdate, updatedLabel } from "./updates";

const at = (s: string) => Date.parse(`2026-12-${s}:00+05:30`);
const next = (generated: string, now = generated) =>
  updatedLabel(nextUpdate(at(generated), at(now)));

test("names the publish after the one this page came from", () => {
  expect(next("24T11:55")).toBe("24 Dec, 5:15 pm"); // built by the 11:10 sync, live at 12:15
  expect(next("24T12:54")).toBe("24 Dec, 5:15 pm");
  expect(next("24T21:55")).toBe("25 Dec, 7:15 am"); // over midnight
});

test("never names a time that has passed by more than half an hour", () => {
  expect(next("24T11:55", "24T17:30")).toBe("24 Dec, 5:15 pm"); // running a little late
  expect(next("24T11:55", "24T18:00")).toBe("24 Dec, 10:15 pm"); // that one was missed
  expect(next("20T11:55", "24T18:00")).toBe("24 Dec, 10:15 pm"); // days old
});

test("the clock is India's", () => {
  expect(clock(at("24T07:15"))).toBe("7:15 am");
  expect(clock(at("24T00:05"))).toBe("12:05 am");
  expect(clock(at("24T12:00"))).toBe("12:00 pm");
  expect(updatedLabel(at("25T00:05"))).toBe("25 Dec, 12:05 am"); // still the 24th in UTC
});

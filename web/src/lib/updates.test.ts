import { expect, test } from "bun:test";
import { clock, nextUpdate, updatedLabel } from "./updates";

const at = (s: string) => Date.parse(`2026-12-${s}:00+05:30`);
const next = (generated: string, now = generated) =>
  updatedLabel(nextUpdate(at(generated), at(now)));

test("names the sync after the one this page's data came from", () => {
  expect(next("24T11:12")).toBe("24 Dec, 5:00 pm"); // fetched by the 11:10 sync
  expect(next("24T11:12", "24T15:40")).toBe("24 Dec, 5:00 pm"); // republished since, same data
  expect(next("24T21:12")).toBe("25 Dec, 7:00 am"); // over midnight
});

test("never names a time that has passed by more than half an hour", () => {
  expect(next("24T11:12", "24T17:20")).toBe("24 Dec, 5:00 pm"); // running a little late
  expect(next("24T11:12", "24T17:45")).toBe("24 Dec, 10:00 pm"); // that one was missed
  expect(next("20T11:12", "24T17:45")).toBe("24 Dec, 10:00 pm"); // days old
});

test("the clock is India's", () => {
  expect(clock(at("24T07:15"))).toBe("7:15 am");
  expect(clock(at("24T00:05"))).toBe("12:05 am");
  expect(clock(at("24T12:00"))).toBe("12:00 pm");
  expect(updatedLabel(at("25T00:05"))).toBe("25 Dec, 12:05 am"); // still the 24th in UTC
});

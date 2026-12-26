import { expect, test } from "bun:test";
import { figure, written } from "./figure";

test("reads the figures the site writes, and writes them the same way", () => {
  for (const text of ["8.4", "10.0", "7", "0", "1,234", "12,345"]) {
    const f = figure(text);
    expect(f && written(f.value, f.decimals)).toBe(text);
  }
});

test("leaves alone what isn't a figure", () => {
  for (const text of ["–", "", "Resting", "#4", "3 of 12"])
    expect(figure(text)).toBeNull();
});

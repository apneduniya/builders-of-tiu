import { afterEach, expect, test } from "bun:test";
import { untouched } from "./quiet";

const real = globalThis.window;
afterEach(() => {
  globalThis.window = real;
});
const page = () => {
  const w = Object.assign(new EventTarget(), { setTimeout });
  globalThis.window = w as unknown as typeof window;
  return w;
};

test("waits until nobody has touched the page for a while", async () => {
  const w = page();
  const t0 = performance.now();
  const touching = setInterval(() => w.dispatchEvent(new Event("scroll")), 10);
  setTimeout(() => clearInterval(touching), 100);
  await untouched(40, 5000);
  expect(performance.now() - t0).toBeGreaterThan(120);
});
test("someone who never stops doesn't hold it up for ever", async () => {
  const w = page();
  const touching = setInterval(() => w.dispatchEvent(new Event("scroll")), 5);
  const t0 = performance.now();
  await untouched(50, 120);
  clearInterval(touching);
  expect(performance.now() - t0).toBeLessThan(400);
});

import { afterEach, expect, test } from "bun:test";
import { touched, untouched } from "./quiet";

const real = globalThis.window;
afterEach(() => {
  globalThis.window = real;
});
const page = () => {
  const w = Object.assign(new EventTarget(), { setTimeout });
  globalThis.window = w as unknown as typeof window;
  return w;
};

test("knows the first touch", async () => {
  const w = page();
  let yes = false;
  const first = touched().then(() => {
    yes = true;
  });
  await Bun.sleep(5);
  expect(yes).toBe(false);
  w.dispatchEvent(new Event("scroll"));
  await first;
  expect(yes).toBe(true);
});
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

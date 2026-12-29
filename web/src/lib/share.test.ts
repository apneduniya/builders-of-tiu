import { afterEach, expect, test } from "bun:test";
import { shareLink } from "./share";

const it = { title: "Asha", text: "Asha", url: "https://site.example/u/asha/" };
const real = Object.getOwnPropertyDescriptor(globalThis, "navigator")!;
afterEach(() => {
  Object.defineProperty(globalThis, "navigator", real);
});
/** A browser whose share sheet ends like this; what is on its clipboard. */
const browser = (sheet?: () => Promise<void>, clipboard = true) => {
  const kept = { text: "what they had" };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      share: sheet,
      clipboard: clipboard && {
        writeText: async (t: string) => {
          kept.text = t;
        },
      },
    },
  });
  return kept;
};
const fails = (name: string) => async () => {
  throw Object.assign(new Error(), { name });
};

test("closing the share sheet leaves the clipboard alone", async () => {
  const kept = browser(fails("AbortError"));
  expect(await shareLink(it)).toBe("closed");
  expect(kept.text).toBe("what they had");
});

test("shared, copied where there is no sheet or it can't open, or neither", async () => {
  expect(browser(async () => {}).text).toBe("what they had");
  expect(await shareLink(it)).toBe("shared");
  for (const sheet of [undefined, fails("NotAllowedError")]) {
    const kept = browser(sheet);
    expect(await shareLink(it)).toBe("copied");
    expect(kept.text).toBe(it.url);
  }
  browser(undefined, false);
  expect(await shareLink(it)).toBe("failed");
});

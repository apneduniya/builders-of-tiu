import { expect, test } from "bun:test";
import { cleanUrl, onLiveSite, PRIVATE_PAGES } from "./analytics";

test("counts on the published address only", () => {
  expect(onLiveSite("https://tiu.example", "https://tiu.example/")).toBe(true);
  expect(onLiveSite("http://127.0.0.1:4318", "https://tiu.example")).toBe(
    false,
  );
  expect(onLiveSite("http://127.0.0.1:4318", "")).toBe(false);
});

test("addresses keep where a visit came from and drop the rest", () => {
  expect(
    cleanUrl("https://x.example/claim/result/?r=ok&utm_source=whatsapp#a"),
  ).toBe("https://x.example/claim/result/?utm_source=whatsapp");
  expect(cleanUrl("$direct")).toBe("$direct");
});

test("settings and claim pages are private", () => {
  for (const p of ["/me/", "/claim/x/", "/me?a=1"])
    expect(PRIVATE_PAGES.test(p)).toBe(true);
  for (const p of ["/", "/method/", "/u/me-too/"])
    expect(PRIVATE_PAGES.test(p)).toBe(false);
});

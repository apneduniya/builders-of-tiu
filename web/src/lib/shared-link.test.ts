import { expect, test } from "bun:test";
import { cleanUrl } from "./analytics";
import { sharedLink } from "./shared-link";

test("a shared link says it was shared, and the visit keeps that", () => {
  const link = sharedLink("https://tiu.example/u/alice/");
  expect(link).toBe("https://tiu.example/u/alice/?utm_source=share");
  expect(cleanUrl(link)).toBe(link);
});

test("sharing on from a tagged page counts as a share, and the rest of the address stays", () => {
  expect(
    sharedLink("https://tiu.example/u/alice/?utm_source=readme&view=all"),
  ).toBe("https://tiu.example/u/alice/?utm_source=share&view=all");
});

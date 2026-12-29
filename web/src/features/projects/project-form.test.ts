import { expect, test } from "bun:test";
import { repoIn } from "./project-form";

test.each([
  "octo/demo",
  " octo/demo/ ",
  "github.com/octo/demo.git",
  "https://github.com/octo/demo",
  "https://github.com/octo/demo?tab=readme-ov-file",
  "https://www.github.com/octo/demo#readme",
  "https://github.com/octo/demo/tree/main/src",
])("%s is octo/demo", (link) => {
  expect(repoIn(link)).toBe("octo/demo");
});

test.each([
  "",
  "octo",
  "https://github.com/octo",
  "octo/demo/tree/main",
  "https://gitlab.com/octo/demo",
])("%s isn't a repository", (link) => {
  expect(repoIn(link)).toBeUndefined();
});

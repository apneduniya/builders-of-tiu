import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ProjectCover } from "./project-cover";

const tint = (...stack: string[]) =>
  /--tint:(#\w+)/.exec(
    renderToStaticMarkup(ProjectCover({ name: "snip", stack })),
  )?.[1];

test("a cover is printed in the project's language, also when that is said by what is built on it", () => {
  expect(tint("dart")).toBe("#00b4ab");
  expect(tint("flutter")).toBe("#00b4ab");
  expect(tint("flutter", "firebase")).toBe("#00b4ab");
  expect(tint("nextjs", "typescript")).toBe("#3178c6");
});

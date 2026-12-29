import { expect, test } from "bun:test";
import { amount, ENTRIES, entriesOf, entryOf } from "./changelog";

const text = "# Title\n\nThe best of it.\n\n## New\n\n- A thing\n";

test("a file becomes an entry, with how it was measured apart", () => {
  const e = entryOf({
    file: "2026-01-02-a-title.md",
    text: `${text}\n## How this was measured\n\n- Twice\n`,
  });
  expect(e).toEqual({
    slug: "a-title",
    path: "/changelog/a-title",
    day: "2026-01-02",
    date: "2 January 2026",
    title: "Title",
    summary: "The best of it.",
    body: "## New\n\n- A thing",
    measured: "- Twice",
  });
});

test("a file that can't be read fails, and so do two with one address", () => {
  for (const f of [
    { file: "a-title.md", text },
    { file: "2026-13-02-a-title.md", text },
    { file: "2026-01-02-A title.md", text },
    { file: "2026-01-02-a.md", text: "The best of it.\n" },
    { file: "2026-01-02-a.md", text: "# Title\n\n## New\n\n- A thing\n" },
    { file: "2026-01-02-a.md", text: `# ${"long ".repeat(8)}\n\nBest.\n` },
  ])
    expect(() => entryOf(f), f.file).toThrow("docs/changelog/");
  expect(() =>
    entriesOf([
      { file: "2026-01-02-a.md", text },
      { file: "2026-02-02-a.md", text },
    ]),
  ).toThrow("two entries");
});

test("newest first", () => {
  const files = ["2026-01-02-a.md", "2026-03-02-b.md", "2026-02-02-c.md"];
  expect(
    entriesOf(files.map((file) => ({ file, text }))).map((e) => e.slug),
  ).toEqual(["b", "c", "a"]);
  expect(ENTRIES.length).toBeGreaterThan(0);
});

test("an amount is read with its commas, and words aren't one", () => {
  expect(amount("1,183 ms")).toBe(1183);
  expect(amount("2.4 s")).toBe(2.4);
  expect(amount("never")).toBeNull();
});

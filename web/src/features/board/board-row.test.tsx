import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { Row } from "@/lib/types";
import { BoardRow, rowsWithBands } from "./board-row";

const row = (id: string, level: Row["level"], rank: number | null) =>
  ({
    id,
    name: `Student ${id}`,
    github: id,
    leetcode: null,
    linkedin: null,
    website: null,
    avatar: false,
    claimed: false,
    year: null,
    dept: null,
    rank,
    score: 50,
    bq: 5,
    level,
    move: { d7: null, d30: null, d365: null, isNew: false },
    why: "",
    parts: {},
    a: 1,
    b: 0,
    activity: [0, 1, 0, 3, 0, 6, 1],
  }) as unknown as Row;

test("the board's rows leave out the level's emblem, which only compact rows show", () => {
  const board = renderToStaticMarkup(
    <ol>
      {rowsWithBands(
        [row("a", "top", 1), row("b", "strong", 2)],
        "github",
        0,
        { top: 1, strong: 1 },
        null,
        2,
      )}
    </ol>,
  );
  expect(board.match(/data-band/g)).toHaveLength(2); // the dividers say the level instead
  expect(board.match(/class="px-row"/g)).toHaveLength(2);
  expect(board).not.toContain("px-lvm");

  const compact = renderToStaticMarkup(
    <BoardRow row={row("a", "top", 1)} board="github" index={0} compact />,
  );
  expect(compact).toContain('class="px-lvm"');
});

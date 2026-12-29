import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Movement } from "./movement";

const said = (d7: number) =>
  renderToStaticMarkup(
    Movement({
      move: { d7, d30: null, d365: null, isNew: false },
      range: "d7",
    }),
  );

test("a move is read out in words that fit its number", () => {
  expect(said(1)).toContain(">Up 1 place in 7 days<");
  expect(said(-1)).toContain(">Down 1 place in 7 days<");
  expect(said(3)).toContain(">Up 3 places in 7 days<");
  expect(said(0)).toContain(">No change in 7 days<");
});

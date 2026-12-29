import { expect, test } from "bun:test";
import { people } from "../src/contributors";

test("people only: no bots, no coding agents, nothing odd", () => {
  expect(
    people([
      { login: "riya-sample", type: "User", contributions: 40 },
      { login: "renovate", type: "Bot", contributions: 9 },
      { login: "ci[bot]", type: "User", contributions: 8 },
      { login: "claude", type: "User", contributions: 7 },
      { type: "Anonymous", contributions: 3 },
      { login: "arjun1", type: "User", contributions: 1 },
    ]),
  ).toEqual([{ login: "riya-sample", commits: 40 }, { login: "arjun1", commits: 1 }]);
  expect(people({ message: "Not Found" })).toEqual([]);
});

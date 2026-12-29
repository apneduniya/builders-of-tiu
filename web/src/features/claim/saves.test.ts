import { afterEach, expect, spyOn, test } from "bun:test";
import * as tracking from "@/lib/track";
import { api } from "./client";
import { savedAs } from "./saves";

const patch = (o: object) => ({ method: "PATCH", body: JSON.stringify(o) });

test("a save is called by what it did, and a read isn't one", () => {
  expect(savedAs("/api/join", { method: "POST" }, { status: 200 })).toEqual([
    "joined",
    {},
  ]);
  expect(
    savedAs(
      "/api/me/projects?repo=ann/one",
      { method: "DELETE" },
      { status: 200 },
    ),
  ).toEqual(["project taken down", {}]);
  expect(savedAs("/api/me", undefined, { status: 200 })).toBeNull();
  expect(
    savedAs(
      "/api/me/leetcode/verify",
      { method: "POST" },
      { status: 202 },
    )?.[0],
  ).toBe("leetcode check waits");
});

test("which settings were saved is sent, not what they were set to", () => {
  const said = savedAs(
    "/api/me",
    patch({ linkedin: "https://linkedin.com/in/ann", dept: "CSE" }),
    { status: 200 },
  );
  expect(said).toEqual(["settings saved", { settings: ["linkedin", "dept"] }]);
});

test("a save that failed says why in the server's fixed words, without its message", () => {
  const data = {
    error: "taken",
    field: "linkedin",
    message: "ann@example.com has it",
  };
  expect(
    savedAs("/api/join", { method: "POST" }, { status: 409, data }),
  ).toEqual([
    "save failed",
    { what: "joined", status: 409, reason: "taken", field: "linkedin" },
  ]);
});

const fetched = spyOn(globalThis, "fetch");
const tracked = spyOn(tracking, "track");
afterEach(() => {
  fetched.mockReset();
  tracked.mockReset();
});

test("a save is tracked once it is answered, and when nothing answers", async () => {
  fetched.mockImplementation((async () =>
    Response.json({ page: "/projects/x/" })) as unknown as typeof fetch);
  await api("/api/me/projects", { method: "POST", body: "{}" }, { new: true });
  expect(tracked.mock.calls).toEqual([["project saved", { new: true }]]);
  tracked.mockClear();
  fetched.mockImplementation((async () => {
    throw new TypeError("offline");
  }) as unknown as typeof fetch);
  expect(api("/api/me/unclaim", { method: "POST" })).rejects.toThrow("offline");
  await Bun.sleep(1);
  expect(tracked.mock.calls).toEqual([
    ["save failed", { what: "unclaimed", status: 0 }],
  ]);
});

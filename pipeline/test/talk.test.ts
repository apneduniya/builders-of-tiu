import { expect, test } from "bun:test";
import { countOf, NOBODY, type Talk } from "../src/talk";
import { talkMessage } from "../src/talk-news";
import { Cheer, NewComment, Report, Text } from "../src/talk-schema";

const say = (t: unknown) => {
  const r = Text.safeParse(t);
  return r.success ? r.data : null;
};

test("a comment is tidied, and kept as the text it is", () => {
  expect(say("  Nice\t work \r\n\r\n\r\n\r\nMore? ")).toBe(
    "Nice work\n\nMore?",
  );
  expect(say("<script>alert(1)</script>")).toBe("<script>alert(1)</script>");
  expect(say("a\u202Egnp.exe")).toBe("a gnp.exe");
  expect(say("👩‍💻 good")).toBe("👩‍💻 good");
  expect(say(`Z${"\u0301".repeat(40)}algo`)!.length).toBeLessThan(12);
  expect(say("দারুণ কাজ")).toBe("দারুণ কাজ");
  const spelled = "\u0989\u09a6\u09cd\u200c\u09af\u09be\u09aa\u09a8";
  expect(say(spelled)).toBe(spelled);
});

test("and refused when it is empty, long, or gives someone away", () => {
  for (const t of [
    undefined,
    null,
    5,
    {},
    "",
    " \n ",
    "x",
    "y".repeat(301),
    "mail me@example.com",
    "call 9876543210",
    "follow instagram.com/me",
  ])
    expect(say(t)).toBeNull();
  expect(say("y".repeat(300))).toHaveLength(300);
});

test("nothing else gets in with it", () => {
  const ok = { repo: "riya/snip", text: "Good one" };
  const id = "abcdefgh01234567".replace(/[6-9]/g, "a");
  expect(NewComment.parse(ok)).toEqual({ ...ok, parent: null });
  expect(NewComment.safeParse({ ...ok, parent: id }).success).toBe(true);
  for (const bad of [
    { parent: "1 OR 1=1" },
    { repo: "../x" },
    { repo: "a/b/c" },
    { github_id: "someone" },
    { at: "2020-01-01" },
  ])
    expect(NewComment.safeParse({ ...ok, ...bad }).success).toBe(false);
  expect(Cheer.parse({ repo: "riya/snip", on: true })).toEqual({
    repo: "riya/snip",
    on: true,
    note: null,
  });
  for (const bad of [
    { on: "yes" },
    { on: true, note: "toString" },
    { on: true, times: 50 },
  ])
    expect(Cheer.safeParse({ repo: "riya/snip", ...bad }).success).toBe(false);
  expect(Report.safeParse({ id: "x" }).success).toBe(false);
});

test("deleted ones aren't counted, their answers are", () => {
  const by = { id: "riya", name: "Riya", avatar: false, level: null };
  const said = { id: "a", by, at: "", text: "Hi", note: null };
  const t: Talk = {
    ...NOBODY,
    threads: [
      { ...said, replies: [said] },
      { id: "b", gone: true, replies: [said] },
    ],
  };
  expect(countOf(t)).toBe(3);
});

test("Adarsh hears of new and reported comments, once and briefly", () => {
  const x = (i: number) => ({
    id: `id${i}`,
    repo: "riya/snip",
    text: `Comment\n${i}`,
    at: "",
    person: "arjun",
  });
  expect(talkMessage([], [])).toBeNull();
  expect(talkMessage([x(1)], [])).toContain("*arjun* on riya/snip: Comment 1");
  expect(
    talkMessage(
      Array.from({ length: 11 }, (_, i) => x(i)),
      [],
    ),
  ).toContain("and 3 more");
  expect(talkMessage([], [{ ...x(2), n: 1 }])).toContain("(id2)");
});

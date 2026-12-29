import { expect, test } from "bun:test";
import { cleanProject, readEntry } from "../src/project-schema";
import { cleanDemo, cleanLink, isOff, tagKey } from "../src/submitted";

const good = { name: " Snip ", does: "Blocks ads and trackers.", kind: "tools", live: "getsnip.pages.dev", about: "One.\r\n\r\n\r\n\r\nTwo.", demo: "https://youtu.be/OL2nFczDWso?t=3", looking: ["AI", "Design"], shots: [] };

test("a project as typed, tidied", () => {
  expect(cleanProject(good)).toEqual({
    ok: true,
    value: { name: "Snip", does: "Blocks ads and trackers", kind: "tools", tag: null, live: "https://getsnip.pages.dev/", about: "One.\n\nTwo.", demo: "https://www.youtube.com/watch?v=OL2nFczDWso", looking: ["Design", "AI"], shots: [] },
  });
});

test("says which field is wrong", () => {
  const bad = (o: object): string => {
    const r = cleanProject({ ...good, ...o });
    return r.ok ? "" : Object.keys(r.errors).join();
  };
  expect(bad({ name: "" })).toBe("name");
  expect(bad({ name: "x".repeat(41) })).toBe("name");
  expect(bad({ does: "app" })).toBe("does");
  expect(bad({ kind: "toString" })).toBe("kind");
  expect(bad({ demo: "https://evil.example/watch?v=OL2nFczDWso" })).toBe("demo");
  expect(bad({ about: "Write to me@example.com" })).toBe("about");
  expect(bad({ about: "call 9876543210" })).toBe("about");
  expect(bad({ looking: ["Boss"] })).toBe("looking");
  expect(bad({ shots: ["../../avatars/x.webp"] })).toBe("shots");
  expect(bad({ shots: Array(5).fill("riya-abcdefgh12345678.webp") })).toBe("shots");
  expect(bad({ name: 5 })).toBe("name");
  expect(bad({ about: { a: 1 } })).toBe("about");
  expect(bad({ shots: "x" })).toBe("shots");
  expect(cleanProject(null).ok).toBe(false);
  // everything at once, the tag too
  expect(bad({ name: "", does: "", live: "ftp://x", kind: "other", tag: "!", demo: "x" }).split(",").sort()).toEqual(["demo", "does", "live", "name", "tag"]);
});

test("a tag of their own, unless it is one of ours by another name", () => {
  const tag = (t: unknown) => {
    const r = cleanProject({ ...good, kind: "other", tag: t });
    return r.ok ? [r.value.kind, r.value.tag, tagKey(r.value)] : Object.keys(r.errors).join();
  };
  expect(tag(" Campus  life ")).toEqual(["other", "Campus life", "x-campus-life"]);
  expect(tag("campus LIFE")).toEqual(["other", "campus LIFE", "x-campus-life"]);
  expect(tag("developer tools")).toEqual(["code", null, "code"]);
  expect(tag("E-commerce")).toEqual(["shop", null, "shop"]);
  expect(tag("constructor")).toEqual(["other", "constructor", "x-constructor"]); // a word every object knows
  for (const t of [undefined, "", "x", '"] {}', "<b>", "call 9876543210", "x".repeat(21)]) expect(tag(t)).toBe("tag");
  // left over from before they chose one of ours
  expect(cleanProject({ ...good, tag: "Campus life" })).toMatchObject({ value: { kind: "tools", tag: null } });
});

test("links: https to a real host only", () => {
  expect(cleanLink("http://example.com/a")).toBe("https://example.com/a");
  for (const s of ["javascript:alert(1)", "https://127.0.0.1/", "https://localhost/", "https://[::1]/", "https://a:b@example.com/", "https://example.com:8080/", "https://box.internal/", "ftp://example.com", "https://2130706433/", ""]) expect(cleanLink(s)).toBeNull();
  expect(cleanDemo("https://www.loom.com/share/f7cded69452940febdef5de0c7bb038b?sid=1")).toBe("https://www.loom.com/share/f7cded69452940febdef5de0c7bb038b");
  expect(cleanDemo("https://loom.com.evil.example/share/f7cded69452940febdef5de0c7bb038b")).toBeNull();
});

test("rows: shown, taken down, or unreadable", () => {
  const row = { repo: "riya/snip", github_id: "U_riya", person_id: "riya", added_at: "2026-12-27", off: 0, data: JSON.stringify({ ...good, full: "Riya/Snip", stars: 3, lang: "Go" }) };
  expect(readEntry(row)[0]).toMatchObject({ repo: "Riya/Snip", person: "riya", stars: 3, lang: "Go", name: "Snip" });
  expect(readEntry({ ...row, off: 1 }).map(isOff)).toEqual([true]);
  // its maker has another username now
  for (const off of [0, 1]) expect(readEntry({ ...row, off }, { U_riya: "riya-new", U_x: "riya" })[0]!.person).toBe("riya-new");
  expect(readEntry(row, { U_x: "x" })[0]!.person).toBe("riya");
  expect(readEntry({ ...row, data: "{" })).toEqual([]);
});

test("the pictures are of the address its maker gave, and Adarsh hears of each new one", async () => {
  const { toLookAt, unseen } = await import("../src/projects");
  const { projectMessage } = await import("../src/claims-sync");
  const row = { repo: "riya/snip", github_id: "U_riya", person_id: "riya", added_at: "2026-12-27", off: 0, data: JSON.stringify({ ...good, full: "Riya/Snip" }) };
  const e = readEntry(row);
  const people = [{ github: "Riya", gh: { repos: [{ name: "Snip", homepage: "https://old.example.com", lang: "Go" }] } }] as never;
  const [x] = toLookAt(people, e);
  expect(x).toMatchObject({ key: "Riya/Snip", asked: "https://getsnip.pages.dev/", r: { homepage: "https://getsnip.pages.dev/", lang: "Go" } });
  expect(toLookAt(people, readEntry({ ...row, off: 1 }))[0]!.r.homepage).toBe("https://old.example.com");
  const old = { "Riya/Snip": { checkedAt: 1 } } as never;
  expect(unseen(x!, old)).toBe(true);
  expect(unseen(x!, { "Riya/Snip": { asked: x!.asked } } as never)).toBe(false);
  expect(projectMessage([], e)).toContain("*Snip* by riya");
  expect(projectMessage(e, e)).toBeNull();
}, 60_000); // it loads Playwright, which takes longer than the usual 5 s on a busy machine

test("words spelled with a joiner stay whole, in Bengali as in an emoji", () => {
  for (const name of ["\u0989\u09a6\u09cd\u200c\u09af\u09be\u09aa\u09a8", "\u{1F469}\u200d\u{1F4BB} notes"]) expect(cleanProject({ ...good, name })).toMatchObject({ ok: true, value: { name } });
  expect(cleanProject({ ...good, name: "Notes\u200b\u0007 app" })).toMatchObject({ ok: true, value: { name: "Notes app" } });
});

test("two Bengali or Hindi words that differ in a vowel sign are two tags", () => {
  const key = (tag: string) => tagKey({ kind: "other", tag });
  expect(key("\u0996\u09c7\u09b2\u09be")).not.toBe(key("\u0996\u09cb\u09b2\u09be"));
  expect(key("\u0915\u0932\u093e")).not.toBe(key("\u0915\u0932"));
  expect(key("Campus  life!")).toBe("x-campus-life");
});

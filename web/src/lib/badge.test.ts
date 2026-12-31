import { expect, test } from "bun:test";
import { badgeLine, badgeSnippet, projectBadgeSnippet } from "./badge";

test("shows a rank in the top 50 and the level below it", () => {
  const gh = (
    rank: number | null,
    level: "top" | "builder" | "starting" | "newcomer",
  ) => ({ gh: { rank, level }, lc: null });
  expect(badgeLine(gh(4, "top"))).toBe("#4 at TIU on GitHub");
  expect(badgeLine(gh(50, "builder"))).toBe("#50 at TIU on GitHub");
  expect(badgeLine(gh(51, "builder"))).toBe("Builder on GitHub");
  expect(badgeLine(gh(null, "starting"))).toBe("Building on GitHub");
  expect(badgeLine(gh(170, "newcomer"))).toBe("Building in public");
  expect(badgeLine({ gh: null, lc: { rank: 2, level: "strong" } })).toBe(
    "#2 at TIU on LeetCode",
  );
  expect(badgeLine({ gh: null, lc: null })).toBe("Building in public");
});

test("the snippet links to the profile and says where the visit came from", () => {
  const s = badgeSnippet("https://tiu.example", "alice", "#4 at TIU on GitHub");
  expect(s).toContain('href="https://tiu.example/u/alice/?utm_source=readme"');
  expect(s).toContain('src="https://tiu.example/u/alice/badge.png"');
});

test("someone from another college never gets a badge that says they are at TIU", () => {
  const p = {
    gh: { rank: 4, level: "top" as const },
    lc: null,
    elsewhere: true,
  };
  expect(badgeLine(p)).not.toContain("TIU");
  expect(
    badgeSnippet("https://tiu.example", "a", badgeLine(p), true),
  ).not.toContain("Techno India University");
});

test("a project's badge leads to its page, whatever its name has in it", () => {
  const s = projectBadgeSnippet("https://tiu.example", "/u/a/p/x", 'A "b" <c>');
  expect(s).toContain('href="https://tiu.example/u/a/p/x/?utm_source=readme"');
  expect(s).toContain('src="https://tiu.example/u/a/p/x/badge.png"');
  expect(s).toContain('alt="A &quot;b&quot; &lt;c> on Builders of TIU"');
});

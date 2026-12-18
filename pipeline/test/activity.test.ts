import { describe, expect, test } from "bun:test";
import { buildWeeks, type CommitMeta, classifyRepo, extraDays, validStarRate, weekIndex } from "../src/activity";
import { isAcceptedByOthers, isSelfMergedTeamPR } from "../src/score";
import type { PullRequest } from "../src/sources/github";

const c = (o: Partial<CommitMeta> & { day?: string } = {}): CommitMeta => ({
  authoredDate: o.authoredDate ?? `${o.day ?? "2026-05-04"}T10:00:00Z`,
  committedDate: o.committedDate ?? `${o.day ?? "2026-05-04"}T10:00:00Z`,
  additions: o.additions ?? 20,
  deletions: o.deletions ?? 3,
  message: o.message ?? "add login form",
  committer: o.committer ?? { user: { login: "alice" } },
});
const repo = { isProfile: false, repoCreatedAt: "2026-01-01T00:00:00Z" };

describe("commit filter", () => {
  test("real commits count, one day each", () => {
    const a = classifyRepo([c({ day: "2026-05-04" }), c({ day: "2026-05-04", message: "fix" }), c({ day: "2026-05-11" })], repo);
    expect(a.days).toEqual(["2026-05-04", "2026-05-11"]);
    expect(a.passRate).toBe(1);
  });
  test("bot-committed work (scheduled Actions) doesn't count", () => {
    const a = classifyRepo([c({ committer: { user: { login: "github-actions[bot]" } } })], repo);
    expect(a.days).toEqual([]);
    expect(a.excluded.bot).toBe(1);
  });
  test("the profile README repo never counts", () => {
    expect(classifyRepo([c()], { ...repo, isProfile: true }).excluded.profile).toBe(1);
  });
  test("one- and two-line changes don't count", () => {
    expect(classifyRepo([c({ additions: 1, deletions: 1 })], repo).excluded.tiny).toBe(1);
    expect(classifyRepo([c({ additions: 2, deletions: 1 })], repo).days.length).toBe(1);
  });
  test("a message repeated by a scheduled job doesn't count; GitHub's web defaults do", () => {
    const daily = Array.from({ length: 25 }, (_, i) => c({ day: `2026-03-${String(i + 1).padStart(2, "0")}`, message: "chore: daily README update" }));
    expect(classifyRepo([...daily, c()], repo).excluded.repeated).toBe(25);
    const uploads = Array.from({ length: 25 }, (_, i) => c({ day: `2026-03-${String(i + 1).padStart(2, "0")}`, message: "Add files via upload" }));
    expect(classifyRepo(uploads, repo).days.length).toBe(25);
  });
  test("commits dated before the repo existed (imported or backdated) don't count", () => {
    expect(classifyRepo([c({ day: "2025-06-01" })], repo).excluded.early).toBe(1);
  });
  test("the day is the committer date, not the editable author date", () => {
    const a = classifyRepo([c({ authoredDate: "2026-02-01T00:00:00Z", committedDate: "2026-05-04T10:00:00Z" })], repo);
    expect(a.days).toEqual(["2026-05-04"]);
  });
  test("days beyond the 100-commit sample count only for mostly-clean repos", () => {
    const clean = classifyRepo([c()], repo);
    expect(extraDays(["2026-01-05", "2026-04-01"], clean, "2026-03-01", false)).toEqual(["2026-01-05"]);
    const farmed = classifyRepo([c({ additions: 1, deletions: 0 })], repo);
    expect(extraDays(["2026-01-05"], farmed, "2026-03-01", false)).toEqual([]);
  });
});

describe("build weeks", () => {
  test("public weeks count fully, private-only weeks 25%, volume doesn't matter", () => {
    const start = "2026-01-04";
    expect(weekIndex("2026-01-10", start)).toBe(0);
    expect(weekIndex("2026-01-11", start)).toBe(1);
    const bw = buildWeeks(["2026-01-05", "2026-01-06", "2026-01-12"], new Set([0, 1, 2, 3]), start);
    expect(bw).toEqual({ publicWeeks: 2, verifiedPrivateWeeks: 0, privateOnlyWeeks: 2, points: ((2 + 0.5) / 52) * 16 });
  });
  test("verified private weeks count 75%, and a week that is also public isn't counted twice", () => {
    const start = "2026-01-04";
    const bw = buildWeeks(["2026-01-05"], new Set([0, 1, 2, 3]), start, ["2026-01-04", "2026-01-11", "2026-01-18"]);
    // week 0 public; weeks 1 and 2 verified private; week 3 private only
    expect(bw).toEqual({ publicWeeks: 1, verifiedPrivateWeeks: 2, privateOnlyWeeks: 1, points: ((1 + 1.5 + 0.25) / 52) * 16 });
  });
  test("verified weeks outside the window are ignored", () => {
    expect(buildWeeks([], new Set(), "2026-01-04", ["2025-06-01", "2027-06-01"]).verifiedPrivateWeeks).toBe(0);
  });
  test("every week public is the full 16", () => {
    const days = Array.from({ length: 52 }, (_, i) => new Date(Date.parse("2026-01-05") + i * 7 * 86_400_000).toISOString().slice(0, 10));
    expect(buildWeeks(days, new Set(), "2026-01-04").points).toBe(16);
  });
});

describe("accepted by others", () => {
  const pr = (o: Partial<PullRequest>): PullRequest => ({
    additions: 50, deletions: 2, title: "Add retry", createdAt: "2026-06-01T00:00:00Z", mergedBy: { login: "maintainer" },
    repository: { nameWithOwner: "org/lib", stargazerCount: 40, owner: { login: "org", createdAt: "2020-01-01T00:00:00Z" } }, ...o,
  });
  test("merged by a maintainer into an established repo counts", () => expect(isAcceptedByOthers(pr({}), "alice")).toBe(true));
  test("self-merged doesn't count", () => expect(isAcceptedByOthers(pr({ mergedBy: { login: "Alice" } }), "alice")).toBe(false));
  test("a repo whose owner account was days old doesn't count", () =>
    expect(isAcceptedByOthers(pr({ repository: { nameWithOwner: "alt/x", stargazerCount: 0, owner: { login: "alt", createdAt: "2026-05-20T00:00:00Z" } } }), "alice")).toBe(false));
  test("older cached PRs without the new fields still count", () =>
    expect(isAcceptedByOthers(pr({ mergedBy: undefined, createdAt: undefined }), "alice")).toBe(true));
  test("self-merged into an established team repo counts at reduced weight", () => {
    expect(isSelfMergedTeamPR(pr({ mergedBy: { login: "alice" } }), "alice")).toBe(true);
    expect(isSelfMergedTeamPR(pr({}), "alice")).toBe(false);
  });
  test("self-merged into a brand-new org doesn't count at all", () =>
    expect(
      isSelfMergedTeamPR(pr({ mergedBy: { login: "alice" }, repository: { nameWithOwner: "alt/x", stargazerCount: 0, owner: { login: "alt", createdAt: "2026-05-20T00:00:00Z" } } }), "alice"),
    ).toBe(false));
});

describe("stars", () => {
  test("throwaway accounts' stars don't count", () => {
    const real = { starredAt: "2026-05-01T00:00:00Z", createdAt: "2021-01-01T00:00:00Z", repos: 0 };
    const young = { starredAt: "2026-05-01T00:00:00Z", createdAt: "2026-04-25T00:00:00Z", repos: 3 };
    const fake = { starredAt: "2026-05-01T00:00:00Z", createdAt: "2026-04-25T00:00:00Z", repos: 0 };
    expect(validStarRate([real, young, fake, fake])).toBe(0.5);
    expect(validStarRate([])).toBe(1);
  });
});

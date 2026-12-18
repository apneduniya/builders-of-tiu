import { describe, expect, test } from "bun:test";
import { buildSnapshot } from "../src/build";
import { applyClaims, type ClaimRow, type ClaimsFile, cleanLinkedIn, finalYearClass, joinLines, yearFromClass } from "../src/claims";
import type { PersonRaw } from "../src/fetch";
import type { GitHubUser } from "../src/sources/github";

const DEC = Date.parse("2026-12-18T00:00:00Z");
const MAY = Date.parse("2027-05-01T00:00:00Z");
const AUG = Date.parse("2027-08-01T00:00:00Z");

const claim = (o: Partial<ClaimRow> = {}): ClaimRow => ({
  github_id: "U_alice",
  person_id: "alice",
  login: "alice",
  class_of: null,
  dept: null,
  linkedin: null,
  leetcode: null,
  leetcode_verified_at: null,
  hidden: 0,
  claimed_at: "2026-12-18T10:00:00Z",
  ...o,
});
const file = (claims: ClaimRow[], joins: ClaimsFile["joins"] = []): ClaimsFile => ({ exportedAt: "2026-12-18T10:00:00Z", claims, joins });

describe("year from graduating class", () => {
  test("academic year turns over in July", () => {
    expect(finalYearClass(DEC)).toBe(2027);
    expect(finalYearClass(MAY)).toBe(2027);
    expect(finalYearClass(AUG)).toBe(2028);
  });
  test("class of 2028 is 3rd year in Dec 2026 and 4th year after July 2027", () => {
    expect(yearFromClass(2028, DEC)).toEqual({ status: "student", year: "3rd" });
    expect(yearFromClass(2028, AUG)).toEqual({ status: "student", year: "4th" });
  });
  test("final year, first year, and graduates", () => {
    expect(yearFromClass(2027, DEC).year).toBe("4th");
    expect(yearFromClass(2030, DEC).year).toBe("1st");
    expect(yearFromClass(2031, DEC).year).toBe("1st"); // five-year programmes
    expect(yearFromClass(2026, DEC)).toEqual({ status: "graduate", year: null });
  });
});

describe("LinkedIn", () => {
  test("profile URLs are normalised", () => {
    expect(cleanLinkedIn("linkedin.com/in/alice-das")).toBe("https://www.linkedin.com/in/alice-das");
    expect(cleanLinkedIn("https://in.linkedin.com/in/alice-das/")).toBe("https://www.linkedin.com/in/alice-das");
  });
  test("anything else is dropped", () => {
    expect(cleanLinkedIn("https://linkedin.com/company/acme")).toBeNull();
    expect(cleanLinkedIn("https://evil.example/linkedin.com/in/x")).toBeNull();
    expect(cleanLinkedIn("javascript:alert(1)")).toBeNull();
    expect(cleanLinkedIn(null)).toBeNull();
  });
});

describe("applyClaims", () => {
  const loginOf = new Map([["U_alice", "alice"]]);
  test("graduating class, department and verified LeetCode become overrides", () => {
    const a = applyClaims(file([claim({ class_of: 2028, dept: "CSE", leetcode: "AliceLC", leetcode_verified_at: "2026-12-18" })]), {}, [], loginOf, DEC);
    expect(a.manual.class_of).toEqual({ alice: 2028 });
    expect(a.manual.year).toEqual({ alice: "3rd" });
    expect(a.manual.status).toEqual({ alice: "student" });
    expect(a.manual.dept).toEqual({ alice: "CSE" });
    expect(a.manual.leetcode).toEqual({ alice: "alicelc" });
    expect(a.claimed.has("U_alice")).toBe(true);
  });
  test("an unverified LeetCode and an unknown department are ignored", () => {
    const a = applyClaims(file([claim({ dept: "Astrology", leetcode: "x" })]), {}, [], loginOf, DEC);
    expect(a.manual.dept).toBeUndefined();
    expect(a.manual.leetcode).toBeUndefined();
  });
  test("hidden claims join the suppress list and are not marked claimed", () => {
    const a = applyClaims(file([claim({ hidden: 1 })]), {}, ["someone"], loginOf, DEC);
    expect(a.suppress).toEqual(["someone", "alice"]);
    expect(a.claimed.size).toBe(0);
  });
  test("matching uses the node id, so a renamed login still applies", () => {
    const a = applyClaims(file([claim({ login: "old-name", dept: "IT" })]), {}, [], new Map([["U_alice", "new-name"]]), DEC);
    expect(a.manual.dept).toEqual({ "new-name": "IT" });
  });
  test("does not mutate the hand overrides", () => {
    const manual = { dept: { bob: "ECE" } };
    applyClaims(file([claim({ dept: "IT" })]), manual, [], loginOf, DEC);
    expect(manual).toEqual({ dept: { bob: "ECE" } });
  });
  test("no claims file changes nothing", () => {
    const a = applyClaims(null, { dept: { bob: "ECE" } }, ["x"], loginOf, DEC);
    expect(a.manual).toEqual({ dept: { bob: "ECE" } });
    expect(a.suppress).toEqual(["x"]);
  });
});

describe("join requests", () => {
  test("only pending requests reach the review list", () => {
    const lines = joinLines(file([], [
      { github_id: "U1", login: "newbie", class_of: 2029, dept: "CSE", created_at: "2026-12-18T00:00:00Z", status: "pending" },
      { github_id: "U2", login: "done", class_of: 2029, dept: "CSE", created_at: "2026-12-18T00:00:00Z", status: "approved" },
    ]));
    expect(lines.join("\n")).toContain("newbie: graduating 2029, CSE");
    expect(lines.join("\n")).not.toContain("done");
  });
});

describe("snapshot with claims", () => {
  const user = { id: "U_alice", login: "alice", name: "Alice Das", bio: "Techno India University", company: null, location: null, websiteUrl: null, createdAt: "2024-01-01T00:00:00Z", followers: { totalCount: 0 }, socialAccounts: { nodes: [{ provider: "LINKEDIN", url: "https://www.linkedin.com/in/alice-from-github" }] }, organizations: { nodes: [] }, repositories: { totalCount: 0, nodes: [] }, contributionsCollection: { totalCommitContributions: 0, restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 0, weeks: [] } } } as unknown as GitHubUser;
  const raw: PersonRaw = { key: "alice", sources: ["test"], leetcode: [], github: { user, prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "" } };
  test("claimed people carry the mark, their LinkedIn and their year; scores are unchanged", () => {
    const before = buildSnapshot([raw], {}, [], DEC).snapshot.people[0]!;
    const a = applyClaims(file([claim({ class_of: 2028, dept: "CSE", linkedin: "linkedin.com/in/alice-das" })]), {}, [], new Map([["U_alice", "alice"]]), DEC);
    const after = buildSnapshot([raw], a.manual, a.suppress, DEC, [], new Set(), a.claimed).snapshot.people[0]!;
    expect(before.claimed).toBe(false);
    expect(after.claimed).toBe(true);
    expect(after.ghId).toBe("U_alice");
    expect(after.linkedin).toBe("https://www.linkedin.com/in/alice-das");
    expect(after.year).toBe("3rd");
    expect(after.dept).toBe("CSE");
    expect(after.classOf).toBe(2028);
    expect(after.gh!.score).toBe(before.gh!.score);
  });
  test("a hidden claim takes the person off the board", () => {
    const a = applyClaims(file([claim({ hidden: 1 })]), {}, [], new Map([["U_alice", "alice"]]), DEC);
    expect(buildSnapshot([raw], a.manual, a.suppress, DEC, [], new Set(), a.claimed).snapshot.people).toHaveLength(0);
  });
});

describe("verified private work (Tier 2)", () => {
  const { realWeeks, appJwt } = require("../src/private-work") as typeof import("../src/private-work");
  const NOW2 = Date.parse("2026-12-18T00:00:00Z");
  const wk = (date: string, a: number, d: number, c: number) => ({ w: Date.parse(date) / 1000, a, d, c });
  test("only the owner's weeks with real commits in the last year count", () => {
    const weeks = realWeeks(
      [
        { author: { node_id: "U_other" }, weeks: [wk("2026-11-01", 100, 0, 3)] },
        { author: { node_id: "U_me" }, weeks: [wk("2026-11-01", 100, 10, 3), wk("2026-11-08", 2, 2, 2), wk("2026-11-15", 0, 0, 0), wk("2025-06-01", 100, 0, 1), wk("2026-11-22", 0, 0, 4)] },
      ],
      "U_me",
      NOW2,
    );
    // tiny week (4 lines over 2 commits) out, empty week out, too old out; no line counts (huge repo) counts on commits
    expect(weeks).toEqual(["2026-11-01", "2026-11-22"]);
  });
  test("the app JWT is RS256 and verifies with the app's key", () => {
    const { generateKeyPairSync, createVerify } = require("node:crypto") as typeof import("node:crypto");
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwt = appJwt("12345", privateKey.export({ type: "pkcs1", format: "pem" }).toString(), NOW2);
    const [h, p, sig] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h!, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    const payload = JSON.parse(Buffer.from(p!, "base64url").toString());
    expect(payload.iss).toBe("12345");
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(600);
    expect(createVerify("RSA-SHA256").update(`${h}.${p}`).verify(publicKey, sig!, "base64url")).toBe(true);
  });
});

import { describe, expect, test } from "bun:test";
import { buildSnapshot } from "../src/build";
import { applyClaims, claimMessage, type ClaimRow, type ClaimsFile, cleanLinkedIn, finalYearClass, joinLines, unfetched, yearFromClass } from "../src/claims";
import type { PersonRaw } from "../src/fetch";
import type { GitHubUser } from "../src/sources/github";

const DEC = Date.parse("2026-12-18T00:00:00Z");
const JUNE = Date.parse("2027-06-30T00:00:00Z");
const JULY = Date.parse("2027-07-01T00:00:00Z");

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
    expect(finalYearClass(JUNE)).toBe(2027);
    expect(finalYearClass(JULY)).toBe(2028);
  });
  test("class of 2028 is 3rd year in Dec 2026 and 4th year from July 2027", () => {
    expect(yearFromClass(2028, DEC)).toBe("3rd");
    expect(yearFromClass(2028, JULY)).toBe("4th");
  });
  test("final year, first year, and past classes", () => {
    expect(yearFromClass(2027, DEC)).toBe("4th");
    expect(yearFromClass(2030, DEC)).toBe("1st");
    expect(yearFromClass(2031, DEC)).toBe("1st"); // five-year programmes
    expect(yearFromClass(2026, DEC)).toBeNull();
  });
});

describe("LinkedIn", () => {
  test("profile URLs are normalised", () => {
    expect(cleanLinkedIn("linkedin.com/in/alice-das")).toBe("https://www.linkedin.com/in/alice-das");
    expect(cleanLinkedIn("https://in.linkedin.com/in/alice-das/")).toBe("https://www.linkedin.com/in/alice-das");
    // as the phone app and a browser copy it: what comes after the profile is left out
    for (const rest of ["?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app", "/?originalSubdomain=in", "#about"])
      expect(cleanLinkedIn(`https://www.linkedin.com/in/alice-das-1a2b3c${rest}`)).toBe("https://www.linkedin.com/in/alice-das-1a2b3c");
  });
  test("anything else is dropped", () => {
    expect(cleanLinkedIn("https://linkedin.com/company/acme")).toBeNull();
    expect(cleanLinkedIn("https://evil.example/?u=linkedin.com/in/alice-das")).toBeNull();
    expect(cleanLinkedIn("https://evil.example/linkedin.com/in/alice-das")).toBeNull();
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
    expect(a.manual.dept).toEqual({ alice: "CSE" });
    expect(a.manual.leetcode).toEqual({ alice: "alicelc" });
    expect(a.claimed.has("U_alice")).toBe(true);
  });
  test("an unverified LeetCode and an unknown department are ignored", () => {
    const a = applyClaims(file([claim({ dept: "Astrology", leetcode: "x" })]), {}, [], loginOf, DEC);
    expect(a.manual.dept).toBeUndefined();
    expect(a.manual.leetcode).toBeUndefined();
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
  const nobio = { id: "U_new", login: "newbie", name: "New Bie", bio: null, company: null, location: null, websiteUrl: null, createdAt: "2026-01-01T00:00:00Z", followers: { totalCount: 0 }, socialAccounts: { nodes: [] }, organizations: { nodes: [] }, repositories: { totalCount: 0, nodes: [] }, contributionsCollection: { totalCommitContributions: 0, restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 0, weeks: [] } } } as unknown as GitHubUser;
  const person: PersonRaw = { key: "newbie", sources: ["joined"], leetcode: [], github: { user: nobio, prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "" } };
  const row = { github_id: "U_new", login: "newbie", class_of: 2029, dept: "CSE", created_at: "2026-12-23T00:00:00Z", status: "joined" };
  const mine = claim({ github_id: "U_new", person_id: "newbie", login: "newbie", class_of: 2029, dept: "CSE" });
  const listed = (f: ClaimsFile, manual = {}, suppress: string[] = []) => {
    const a = applyClaims(f, manual, suppress, new Map([["U_new", "newbie"]]), DEC);
    return buildSnapshot([person], a.manual, a.suppress, DEC, [], new Set(), a.claimed).snapshot.people;
  };
  test("someone who joined by connecting GitHub is listed and claimed, with nothing public about TIU", () => {
    expect(listed(file([], []))).toHaveLength(0);
    const [p] = listed(file([mine], [row]));
    expect(p).toMatchObject({ id: "newbie", claimed: true, dept: "CSE", year: "2nd" });
  });
  test("someone from another college is listed, and marked so their page doesn't say TIU", () => {
    const [p] = listed(file([mine], [{ ...row, college: "Jadavpur University" }]));
    expect(p).toMatchObject({ id: "newbie", claimed: true, elsewhere: true });
    expect(JSON.stringify(p)).not.toContain("Jadavpur");
    for (const college of ["Techno India University", null]) expect(listed(file([mine], [{ ...row, college }]))[0]).not.toHaveProperty("elsewhere");
  });
  test("a veto and an opt-out win over joining, and unclaiming takes them off", () => {
    expect(listed(file([mine], [row]), { reject_tiu: ["newbie"] })).toHaveLength(0);
    expect(listed(file([mine], [row]), {}, ["newbie"])).toHaveLength(0);
    expect(listed(file([], [row]))).toHaveLength(0);
  });
  test("joining is tied to the GitHub account, not to the username", () => {
    expect(listed(file([claim({ ...mine, github_id: "U_other" })], [{ ...row, github_id: "U_other" }]))).toHaveLength(0);
  });
  test("who joined is on the review list", () => {
    expect(joinLines(file([mine], [row])).join("\n")).toContain("newbie: graduating 2029, CSE");
  });
});

describe("the message about new claims", () => {
  const old = claim();
  const join = { github_id: "U_new", login: "newbie", class_of: 2029, dept: "CSE", created_at: "2026-12-24T00:00:00Z", status: "joined" };
  const joiner = claim({ github_id: "U_new", person_id: "newbie", login: "newbie" });
  const listed = claim({ github_id: "U_bob", person_id: "bob", login: "bob" });
  test("says who joined and who was already on the board", () => {
    const text = claimMessage(file([old]), file([old, joiner, listed], [join]));
    expect(text).toContain("2 new claims, 3 in total");
    expect(text).toContain("New on the board: github.com/newbie joined");
    expect(text).toContain("already on the board): github.com/bob.");
    expect(text).not.toContain("alice");
  });
  test("a claim of a listed profile alone still sends one", () => {
    const text = claimMessage(file([old]), file([old, listed]));
    expect(text).toContain("1 new claim, 2 in total");
    expect(text).not.toContain("New on the board");
  });
  test("nothing new, an edited profile, a renamed login or a first run stays quiet", () => {
    expect(claimMessage(file([old]), file([old]))).toBeNull();
    expect(claimMessage(file([old]), file([{ ...old, dept: "CSE", login: "alice2" }]))).toBeNull();
    expect(claimMessage(null, file([old]))).toBeNull();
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

test("someone who joined is asked about again until GitHub answers", () => {
  const join = (login: string, github_id: string) => ({ github_id, login, class_of: null, dept: null, created_at: "2026-12-24T10:00:00Z", status: "joined" });
  const f = file([], [join("Late", "U_late"), join("here", "U_here"), join("renamed", "U_old"), join("gone", "U_gone"), join("never", "U_never")]);
  const people = [
    { key: "late" }, // the fetch failed: a row with nothing in it
    { key: "here", github: { user: { id: "U_here" } } },
    { key: "newname", github: { user: { id: "U_old" } } },
    { key: "gone", githubMissing: "not found" },
  ];
  expect(unfetched(f, people)).toEqual(["late", "never"]);
  expect(unfetched(null, people)).toEqual([]);
});

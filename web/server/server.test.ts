import { describe, expect, test } from "bun:test";
import { idFor, profileFor, validateJoin } from "./claim";
import { cookies, sameOrigin, setCookie, sign, verify } from "./core";
import { validatePatch } from "./me";
import { authorizeUrl, code, LC_HANDLE } from "./upstream";

const KEY = "k".repeat(40);

describe("signed values", () => {
  test("round trip", async () => {
    const t = await sign(KEY, "session", { g: "U1", p: "alice", v: 1 }, 60);
    expect(await verify<{ g: string }>(KEY, "session", t)).toMatchObject({
      g: "U1",
      p: "alice",
      v: 1,
    });
  });
  test("a token for one purpose can't be used for another", async () => {
    const t = await sign(KEY, "join", { g: "U1" }, 60);
    expect(await verify(KEY, "session", t)).toBeNull();
  });
  test("tampering, wrong key and expiry are rejected", async () => {
    const t = await sign(KEY, "session", { g: "U1", p: "alice", v: 1 }, 60);
    const [body, sig] = t.split(".");
    const forged = `${btoa(JSON.stringify({ g: "U2", p: "bob", v: 1, _p: "session", exp: 9e9 })).replace(/=+$/, "")}.${sig}`;
    expect(await verify(KEY, "session", forged)).toBeNull();
    expect(await verify("x".repeat(40), "session", t)).toBeNull();
    expect(await verify(KEY, "session", `${body}.AAAA`)).toBeNull();
    expect(
      await verify(KEY, "session", await sign(KEY, "session", { g: "U1" }, -1)),
    ).toBeNull();
    expect(await verify(KEY, "session", undefined)).toBeNull();
    expect(await verify(KEY, "session", "garbage")).toBeNull();
  });
});

describe("cookies and origin", () => {
  test("Secure only on https; HttpOnly unless asked", () => {
    const https = new Request("https://buildersof.tech/api/me");
    expect(setCookie(https, "s", "v", 10)).toContain("Secure");
    expect(setCookie(https, "s", "v", 10)).toContain("HttpOnly");
    expect(
      setCookie(https, "bt_in", "v", 10, { httpOnly: false }),
    ).not.toContain("HttpOnly");
    expect(
      setCookie(new Request("http://127.0.0.1/"), "s", "v", 10),
    ).not.toContain("Secure");
  });
  test("parses cookies", () => {
    expect(
      cookies(
        new Request("https://x/", {
          headers: { cookie: "a=1; s=x.y; bt_in=alice" },
        }),
      ),
    ).toEqual({ a: "1", s: "x.y", bt_in: "alice" });
  });
  test("writes need our own Origin", () => {
    const req = (o?: string) =>
      new Request("https://buildersof.tech/api/me", {
        method: "PATCH",
        headers: o ? { origin: o } : {},
      });
    expect(sameOrigin(req("https://buildersof.tech"))).toBe(true);
    expect(sameOrigin(req("https://evil.example"))).toBe(false);
    expect(sameOrigin(req())).toBe(false);
  });
});

describe("settings validation", () => {
  test("accepts the allowed fields", () => {
    expect(
      validatePatch(
        {
          classOf: 2028,
          dept: "CSE",
          linkedin: "linkedin.com/in/alice",
        },
        2026,
      ),
    ).toEqual({
      ok: true,
      value: {
        classOf: 2028,
        dept: "CSE",
        linkedin: "https://www.linkedin.com/in/alice",
      },
    });
    expect(
      validatePatch({ classOf: null, dept: null, linkedin: "" }, 2026),
    ).toEqual({
      ok: true,
      value: { classOf: null, dept: null, linkedin: null },
    });
  });
  test("picked projects keep their order; none is the site's own choice", () => {
    expect(validatePatch({ pins: ["zeta", "a.b_c-1"] })).toEqual({
      ok: true,
      value: { pins: '["zeta","a.b_c-1"]' },
    });
    for (const none of [[], null])
      expect(validatePatch({ pins: none })).toEqual({
        ok: true,
        value: { pins: null },
      });
  });
  test("rejects anything else", () => {
    for (const bad of [
      { classOf: 1990 },
      { classOf: 2040 },
      { classOf: "2028" },
      { dept: "Astrology" },
      { linkedin: "https://x.com/a" },
      { hidden: true }, // the board-visibility switch was removed (Adarsh, 18 Dec 2026)
      { admin: true },
      { pins: "app" },
      { pins: ["../etc"] },
      { pins: ["app", "App"] }, // the same repo twice
      { pins: ["a", "b", "c", "d", "e", "f", "g"] },
      [],
      null,
    ]) {
      expect(validatePatch(bad, 2026).ok).toBe(false);
    }
  });
});

describe("GitHub and LeetCode", () => {
  test("the authorize URL asks only for the email address and uses PKCE", () => {
    const u = new URL(
      authorizeUrl(
        { GITHUB_CLIENT_ID: "cid" } as never,
        "https://buildersof.tech/api/auth/callback",
        "st",
        "ch",
      ),
    );
    expect(u.origin).toBe("https://github.com");
    expect(u.searchParams.get("scope")).toBe("user:email");
    expect(u.searchParams.get("code_challenge")).toBe("ch");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("state")).toBe("st");
  });
  test("one-time codes look right and differ", () => {
    // many: one code seldom holds a given letter
    const all = Array.from({ length: 300 }, code);
    for (const c of all)
      expect(c).toMatch(/^tiu-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(new Set(all).size).toBe(300);
  });
  test("LeetCode usernames", () => {
    expect(LC_HANDLE.test("alice_99")).toBe(true);
    expect(LC_HANDLE.test("a b")).toBe(false);
    expect(LC_HANDLE.test("<script>")).toBe(false);
  });
});

describe("GitHub App token (Tier 2)", () => {
  test("the Worker's RS256 JWT verifies with the app's public key", async () => {
    const { generateKeyPairSync, createVerify } = await import("node:crypto");
    const { appJwt } = await import("./app");
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const jwt = await appJwt({
      GITHUB_APP_ID: "777",
      GITHUB_APP_PRIVATE_KEY: pem,
    } as never);
    const [h, p, sig] = jwt.split(".");
    expect(JSON.parse(Buffer.from(p!, "base64url").toString()).iss).toBe("777");
    expect(
      createVerify("RSA-SHA256")
        .update(`${h}.${p}`)
        .verify(publicKey, sig!, "base64url"),
    ).toBe(true);
  });
});

describe("claiming and joining", () => {
  const index = {
    byNode: { U_asha: "asha" },
    people: { asha: {} as never, "old-name": {} as never },
  };
  test("a listed account gets its own profile, whatever it is called now", () =>
    expect(profileFor(index, { g: "U_asha", login: "renamed" })).toEqual({
      id: "asha",
      listed: true,
    }));
  test("someone new gets a profile under their username", () => {
    expect(profileFor(index, { g: "U_new", login: "New_Dev" })).toEqual({
      id: "new-dev",
      listed: false,
    });
    expect(idFor("A.b-C")).toBe("a-b-c");
  });
  test("a username listed under another account can't be taken", () =>
    expect(profileFor(index, { g: "U_new", login: "Old-Name" })).toBeNull());

  const depts = ["CSE"];
  const full = {
    college: "Techno India University",
    tiu: true,
    adult: true,
    classOf: 2028,
    dept: "CSE",
  };
  const bad = (b: Record<string, unknown> | null, listed: boolean) => {
    const r = validateJoin(b, listed, depts, 2026);
    return r.ok ? null : r.field;
  };
  test("joining needs everything; claiming a listed profile only 18+", () => {
    expect(bad(full, false)).toBeNull();
    expect(bad({ ...full, tiu: false }, false)).toBe("tiu");
    expect(bad({ ...full, college: " " }, false)).toBe("college");
    expect(bad({ ...full, adult: "yes" }, false)).toBe("adult");
    expect(bad({ ...full, classOf: null }, false)).toBe("classOf");
    expect(bad({ ...full, dept: null }, false)).toBe("dept");
    expect(bad({ adult: true }, true)).toBeNull();
    expect(bad({}, true)).toBe("adult");
  });
  test("another college needs no TIU tick, and TIU is known however it is typed", () => {
    const college = (c: string, tiu = false) => {
      const r = validateJoin({ ...full, tiu, college: c }, false, depts, 2026);
      return r.ok ? r.value.college : r.field;
    };
    expect(college("  Jadavpur   University ")).toBe("Jadavpur University");
    expect(college("Techno Main Salt Lake")).toBe("Techno Main Salt Lake");
    expect(college("Tiuman College")).toBe("Tiuman College");
    expect(college("tiu")).toBe("tiu"); // the field in error: the tick is missing
    for (const c of ["TIU", "techno india university, West Bengal"])
      expect(college(c, true)).toBe("Techno India University");
  });
  test("what is sent is still checked for a listed profile", () => {
    expect(bad({ adult: true, classOf: 1999 }, true)).toBe("classOf");
    expect(bad({ adult: true, dept: "Astrology" }, true)).toBe("dept");
    expect(bad(null, true)).toBe("body");
  });
});

describe("where sign-in comes back to", () => {
  test("the page it was pressed on, and nowhere else", async () => {
    const { backTo } = await import("../functions/api/auth/start");
    expect(backTo("project")).toBe("/projects/new/");
    expect(backTo("/projects/")).toBe("/projects/");
    expect(backTo("/u/riya-1/p/snip/")).toBe("/u/riya-1/p/snip/");
    for (const to of [
      null,
      "",
      "/me/",
      "//evil.example/projects/",
      "https://evil.example/projects/",
      "/projects/../api/auth/signout/",
      "/u/riya/p/snip/?x=1",
      "/\\evil.example/",
      "/projects/\n",
    ])
      expect(backTo(to)).toBeUndefined();
  });
});

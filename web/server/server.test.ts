import { describe, expect, test } from "bun:test";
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
    const https = new Request("https://tiu.boogles.dev/api/me");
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
      new Request("https://tiu.boogles.dev/api/me", {
        method: "PATCH",
        headers: o ? { origin: o } : {},
      });
    expect(sameOrigin(req("https://tiu.boogles.dev"))).toBe(true);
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
  test("rejects anything else", () => {
    for (const bad of [
      { classOf: 1990 },
      { classOf: 2040 },
      { classOf: "2028" },
      { dept: "Astrology" },
      { linkedin: "https://x.com/a" },
      { hidden: true }, // the board-visibility switch was removed (Adarsh, 18 Dec 2026)
      { admin: true },
      [],
      null,
    ]) {
      expect(validatePatch(bad, 2026).ok).toBe(false);
    }
  });
});

describe("GitHub and LeetCode", () => {
  test("the authorize URL asks for no scopes and uses PKCE", () => {
    const u = new URL(
      authorizeUrl(
        { GITHUB_CLIENT_ID: "cid" } as never,
        "https://tiu.boogles.dev/api/auth/callback",
        "st",
        "ch",
      ),
    );
    expect(u.origin).toBe("https://github.com");
    expect(u.searchParams.get("scope")).toBeNull();
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("state")).toBe("st");
  });
  test("one-time codes look right and differ", () => {
    const a = code();
    expect(a).toMatch(/^tiu-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(a).not.toMatch(/[01OI]/);
    expect(code()).not.toBe(a);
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

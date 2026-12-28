import { describe, expect, test } from "bun:test";
import { piiIn } from "../src/pii";

describe("what must never be public", () => {
  test.each([
    "9876543210",
    "+919876543210",
    "919876543210",
    "09876543210",
    "98765 43210",
    "+91 98765 43210",
    "+91-98765-43210",
    "Call me:\n9876543210",
  ])("a phone number: %j", (s) => expect(piiIn(s)).toStartWith("phone number"));
  test.each(["riya@example.com", "RIYA@EXAMPLE.COM", "Riya@Example.Com"])("an email address: %s", (s) => expect(piiIn(s)).toStartWith("email address"));
  test.each(["https://x.com/riya", "www.x.com/riya", "https://mobile.twitter.com/riya", "Instagram.com/riya", "Find me\nx.com/riya"])("an X or Instagram link: %j", (s) =>
    expect(piiIn(s)).toStartWith("X/Instagram link"),
  );
  test("a date of birth field", () => {
    expect(piiIn({ dob: "2004-01-01" })).toStartWith("date of birth");
    expect(piiIn({ date_of_birth: null })).toStartWith("date of birth");
  });
  // each of these once stopped the build, or would with a looser rule
  test.each([
    "https://www.dropbox.com/scl/fi/abc/resume.pdf",
    "https://riya.wix.com/home",
    "https://www.netflix.com/title/1",
    "https://my-x.com/about",
    "dob",
    "1766900000000",
    "12345 67890",
    "2026-12-28",
  ])("not private: %s", (s) => expect(piiIn(s)).toBeNull());
});

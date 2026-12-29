// What must never be public, however it got into a title or a description. No dependencies: the claim API uses it too, and so
// does the project form, so no lookbehind either: Safari before 16.4 can't read it, and the page would not start.
const PII: [string, RegExp][] = [
  ["email address", /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i],
  // an Indian mobile, as people write it: with or without +91, 91 or 0, in one piece or as two fives
  ["phone number", /(?:^|\W)((?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5})(?!\w)/],
  ["date of birth field", /date_of_birth|"dob"\s*:/i],
  // the site itself or a part of it (mobile.twitter.com), not another whose name ends the same (dropbox.com)
  ["X/Instagram link", /(?:^|[^\w-])((?:twitter\.com|x\.com|instagram\.com)\/)/i],
];

/** What private-looking data a public value contains, if any. */
export function piiIn(value: unknown): string | null {
  // a line break is written as \n in JSON, and that n would hide where a number or an address starts
  const s = (JSON.stringify(value) ?? "").replace(/\\(?:[bfnrt]|u[\da-f]{4})/g, " ");
  for (const [what, re] of PII) {
    const m = s.match(re);
    if (m) return `${what}: ${m[1] ?? m[0]}`;
  }
  return null;
}

// What must never be public, however it got into a title or a description. No dependencies: the claim API uses it too.
const PII: [string, RegExp][] = [
  ["email address", /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/],
  ["phone number", /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/],
  ["date of birth field", /date_of_birth|"dob"/i],
  ["X/Instagram link", /(?:twitter\.com|x\.com|instagram\.com)\//i],
];

/** What private-looking data a public value contains, if any. */
export function piiIn(value: unknown): string | null {
  const s = JSON.stringify(value);
  for (const [what, re] of PII) if (re.test(s)) return `${what}: ${s.match(re)![0]}`;
  return null;
}

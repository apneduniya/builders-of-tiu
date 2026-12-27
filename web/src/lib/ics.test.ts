import { expect, test } from "bun:test";
import type { Hackathon } from "@pipeline/hackathons";
import { icsFor } from "./ics";

const hack: Hackathon = {
  slug: "kolkata-code-ship",
  name: "Kolkata, Code & Ship",
  starts: "2027-01-10T09:00:00+05:30",
  ends: "2027-01-11T18:00:00+05:30",
  applyBy: "2027-01-01T23:59:59+05:30",
  venue: "Salt Lake Stadium",
  city: "Salt Lake",
  team: [2, 4],
  nearby: true,
};

test("hackathon calendar invite escapes commas and keeps India times as UTC instants", () => {
  const ics = icsFor(hack, "2026-12-26T00:00:00.000Z");
  expect(ics).toStartWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n");
  expect(ics).toContain("\r\nSUMMARY:Kolkata\\, Code & Ship\r\n");
  expect(ics).toContain("\r\nDTSTART:20270110T033000Z\r\n");
  expect(ics).toContain("\r\nDTEND:20270111T123000Z\r\n");
  expect(ics).toContain("\r\nLOCATION:Salt Lake Stadium\\, Salt Lake\r\n");
  expect(ics).toContain("\r\nURL:https://kolkata-code-ship.devfolio.co/\r\n");
  expect(ics).toEndWith("END:VCALENDAR\r\n");
});

test("hackathon calendar invite falls back to the city when there is no venue", () => {
  const ics = icsFor({ ...hack, venue: null, city: "Kolkata" });
  expect(ics).toContain("\r\nLOCATION:Kolkata\r\n");
});

test("hackathon calendar invite escapes backslashes and newlines and folds long lines", () => {
  const ics = icsFor({ ...hack, name: "A\\B\nC", venue: null });
  expect(ics).toContain("\r\nSUMMARY:A\\\\B\\nC\r\n");

  const long = icsFor({ ...hack, name: "x".repeat(80) });
  expect(long).toContain(
    `\r\nSUMMARY:${"x".repeat(67)}\r\n ${"x".repeat(13)}\r\n`,
  );
});

test("hackathon calendar invite folds by bytes, never inside a letter, and a name can't add lines of its own", () => {
  const name = "কলকাতা".repeat(10);
  const ics = icsFor({ ...hack, name: `${name}\nBEGIN:VALARM`, venue: null });
  for (const line of ics.split("\r\n"))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(ics.replace(/\r\n /g, "")).toContain(
    `\r\nSUMMARY:${name}\\nBEGIN:VALARM\r\nLOCATION:Salt Lake\r\n`,
  );
});

test("a hackathon whose hours aren't known fills its days, and one without dates has no file", () => {
  const ics = icsFor({
    ...hack,
    allDay: true,
    starts: "2027-01-30T00:00:00+05:30",
    ends: "2027-01-31T23:59:00+05:30",
    url: "https://unstop.com/hackathons/x-1",
  });
  expect(ics).toContain("\r\nDTSTART;VALUE=DATE:20270130\r\n");
  expect(ics).toContain("\r\nDTEND;VALUE=DATE:20270201\r\n");
  expect(ics).toContain("\r\nURL:https://unstop.com/hackathons/x-1\r\n");
  expect(() => icsFor({ ...hack, starts: null, ends: null })).toThrow();
});

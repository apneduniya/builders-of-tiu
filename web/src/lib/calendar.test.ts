import { expect, test } from "bun:test";
import { calendar } from "./calendar";

const event = {
  slug: "hack-tiu",
  name: "Hack, TIU",
  starts: "2027-01-15T09:00:00+05:30",
  ends: "2027-01-16T01:00:00+05:30",
  venue: "Hall A; Level 1",
  city: "Kolkata",
  applyBy: null,
  team: null,
  nearby: false,
};

test("calendar escapes commas and preserves the instant across midnight in India", () => {
  const file = calendar(event, event.starts);
  expect(file).toContain("SUMMARY:Hack\\, TIU\r\n");
  expect(file).toContain("LOCATION:Hall A\\; Level 1\\, Kolkata\r\n");
  expect(file).toContain("DTSTART:20270115T033000Z\r\nDTEND:20270115T193000Z");
  expect(file).toContain("URL:https://hack-tiu.devfolio.co/");
  expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
});

test("long names fold without splitting Unicode or injecting new properties", () => {
  const name = "কলকাতা".repeat(10);
  const file = calendar(
    { ...event, name: `${name}\nTEST`, venue: null },
    event.starts,
  );
  for (const line of file.split("\r\n"))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(file.replace(/\r\n /g, "")).toContain(
    `SUMMARY:${name}\\nTEST\r\nLOCATION:Kolkata`,
  );
});

import { expect, test } from "bun:test";
import type { Hackathon } from "@pipeline/hackathons";
import { days, inWords, over, team } from "./hackathon-text";
import { hackathonLd } from "./structured-data";

const NOW = Date.parse("2026-12-27T00:00:00Z");
const hack: Hackathon = {
  slug: "x",
  name: "Hack X",
  starts: "2027-03-05T18:30:00Z", // midnight in India
  ends: "2027-03-07T09:30:00Z",
  applyBy: "2027-02-10T18:29:00Z",
  venue: "Some Building",
  address: "Some Building, EP Block, Kolkata",
  city: "Salt Lake",
  team: [1, 4],
  nearby: true,
};
const undated = { ...hack, starts: null, ends: null };

test("says when, where and by when, and never guesses a date", () => {
  expect(days(hack)).toBe("6 to 7 Mar");
  expect(team(hack)).toBe("Solo or up to 4");
  expect(inWords(hack, NOW)).toBe(
    "Hack X is an in-person hackathon at Some Building, Salt Lake, from 6 to 7 March 2027. Applications close on 10 February.",
  );
  expect(inWords(undated, NOW)).toContain("haven’t listed its dates yet");
  expect(inWords(hack, Date.parse("2027-04-01"))).toEndWith("It is over.");
});

test("over once it ends, or once applications close on one without a date", () => {
  expect(over(hack, Date.parse("2027-02-12"))).toBe(false);
  expect(over(hack, Date.parse("2027-03-08"))).toBe(true);
  expect(over(undated, NOW)).toBe(false);
  expect(over(undated, Date.parse("2027-02-12"))).toBe(true);
});

test("search engines get an event only when its days and address are known", () => {
  expect(hackathonLd(hack, NOW)).toMatchObject({
    "@type": "Event",
    startDate: hack.starts,
    location: { name: "Some Building" },
  });
  expect(
    hackathonLd(
      { ...hack, allDay: true, starts: "2027-01-30T00:00:00+05:30" },
      NOW,
    ),
  ).toMatchObject({ startDate: "2027-01-30" });
  expect(hackathonLd(undated, NOW)).toBeNull();
  expect(hackathonLd({ ...hack, venue: null }, NOW)).toBeNull();
});

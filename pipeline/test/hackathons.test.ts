import { expect, test } from "bun:test";
import { eventDays, type Hackathon, isOver, pick, pickUnstop, together } from "../src/hackathons";

const NOW = Date.parse("2026-12-24T00:00:00Z");
const hit = (o: object = {}) => ({
  slug: "salt-hack", name: "Salt Hack", status: "publish", private: false, is_online: false,
  starts_at: "2027-03-06T02:30:00+00:00", ends_at: "2027-03-07T09:30:00+00:00",
  state: "West Bengal", city: "Bidhannagar", location: "Some Building, EP Block, Sector V, Bidhannagar, Kolkata, West Bengal, India",
  team_min: 1, team_size: 4, hackathon_setting: { reg_ends_at: "2027-02-10T18:29:00+00:00" }, ...o,
});

test("reads a listing: place in local words, near TIU when it is in Sector V", () => {
  expect(pick([hit()], NOW)).toEqual([{
    slug: "salt-hack", name: "Salt Hack", starts: "2027-03-06T02:30:00+00:00", ends: "2027-03-07T09:30:00+00:00",
    applyBy: "2027-02-10T18:29:00+00:00", venue: "Some Building", city: "Salt Lake", team: [1, 4], nearby: true,
    address: "Some Building, EP Block, Sector V, Bidhannagar, Kolkata, West Bengal, India", source: "Devfolio", url: "https://salt-hack.devfolio.co/",
  }]);
  const other = pick([hit({ location: "Lab, LB Block, Sector 3, Bidhannagar, Kolkata" })], NOW)[0]!;
  expect(other.nearby).toBe(false);
  // a location that is only the city names no venue
  expect(pick([hit({ city: "Kolkata", location: "Kolkata, West Bengal, India" })], NOW)[0]!.venue).toBeNull();
});

test("leaves out what isn't an upcoming in-person hackathon in West Bengal", () => {
  const out = [
    hit({ state: "Karnataka" }), hit({ is_online: true }), hit({ private: true }), hit({ status: "draft" }),
    hit({ ends_at: "2026-12-20T00:00:00+00:00" }), hit({ slug: "evil.example/x" }), {}, null,
  ];
  expect(pick(out, NOW)).toEqual([]);
});

test("one row per hackathon, soonest first, and missing details stay missing", () => {
  const list = pick([hit(), hit(), hit({ slug: "winter-hack", starts_at: "2027-01-06T02:30:00+00:00", hackathon_setting: null, team_min: null })], NOW);
  expect(list.map((h) => h.slug)).toEqual(["winter-hack", "salt-hack"]);
  expect(list[0]).toMatchObject({ applyBy: null, team: null });
});

const unstop = (o: object = {}) => ({
  title: "REFRACT 1.0 Hackathon", details: "<p><strong>Event Dates:</strong>&nbsp;30th&ndash;31st January 2027</p>", status: "LIVE", visibility: "public", region: "hybrid",
  seo_url: "https://unstop.com/hackathons/refract-1", address_with_country_logo: { address: "UEM, Newtown, Kolkata", city: "Kolkata", state: "West Bengal" },
  regnRequirements: { min_team_size: 1, max_team_size: 4, end_regn_dt: "2027-01-09T23:59:00+05:30" }, ...o,
});

test("Unstop: the days come from the organiser's own words, and are left out when there are none", () => {
  expect(pickUnstop([unstop()], NOW)).toEqual([{
    slug: "refract-1-0-hackathon", name: "REFRACT 1.0 Hackathon", starts: "2027-01-30T00:00:00+05:30", ends: "2027-01-31T23:59:00+05:30", allDay: true,
    applyBy: "2027-01-09T23:59:00+05:30", venue: "UEM, Newtown", address: "UEM, Newtown, Kolkata", city: "Kolkata", team: [1, 4], nearby: false, firstOnline: true,
    source: "Unstop", url: "https://unstop.com/hackathons/refract-1",
  }]);
  expect(pickUnstop([unstop({ details: "A hackathon this winter" })], NOW)[0]).toMatchObject({ starts: null, ends: null });
  expect(eventDays("Event Date: 5 March 2027")).toEqual(["2027-03-05T00:00:00+05:30", "2027-03-05T23:59:00+05:30"]);
  for (const s of ["Event Dates: 31st - 30th January 2027", "Event Dates: 30-31 February 2027", "Event Dates: soon", "Registration: 1st January 2027"]) expect(eventDays(s)).toBeNull();
});

test("Unstop: no online ones, other states, coding contests or closed ones", () => {
  const out = [
    unstop({ region: "online" }), unstop({ address_with_country_logo: { address: "x", city: "Pune", state: "Maharashtra" } }),
    unstop({ title: "ByteBlitz", details: "A competitive programming contest" }), unstop({ seo_url: "https://evil.example/" }),
    unstop({ details: "hackathon", regnRequirements: { end_regn_dt: "2026-12-01T00:00:00+05:30" } }), {}, null,
  ];
  expect(pickUnstop(out, NOW)).toEqual([]);
});

test("a hackathon on both sites is listed once, and one that ended keeps its page for half a year", () => {
  const d = pick([hit({ slug: "refract", name: "Refract 1.0" }), hit()], NOW);
  const old = (slug: string, ends: string): Hackathon => ({ ...d[0]!, slug, name: slug, starts: ends, ends });
  const before = [old("week-ago", "2026-12-18T00:00:00Z"), old("long-ago", "2026-01-01T00:00:00Z"), old("called-off", "2027-02-01T00:00:00Z")];
  expect(together(d, pickUnstop([unstop()], NOW), before, NOW).map((h) => h.slug)).toEqual(["week-ago", "refract", "salt-hack"]);
});

test("one listed only on Unstop stays after its applications close, and has a page once it is over", () => {
  const listed = pickUnstop([unstop()], NOW);
  const [one] = listed;
  expect(one!.starts).not.toBeNull();
  const day = 86_400_000;
  const closed = Date.parse(one!.applyBy!) + day;
  const later = together([], [], listed, closed);
  expect(later).toEqual(listed);
  expect(together([], [], later, Date.parse(one!.ends!) + day)).toEqual(listed);
  // gone while it still took applications: called off. Without a date there is nothing left to go to
  expect(together([], [], listed, Date.parse(one!.applyBy!) - day)).toEqual([]);
  expect(together([], [], [{ ...one!, starts: null, ends: null }], closed).every((h) => isOver(h, closed))).toBe(true);
});

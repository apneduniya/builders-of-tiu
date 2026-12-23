import { expect, test } from "bun:test";
import { pick } from "../src/hackathons";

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
  const list = pick([hit(), hit(), hit({ slug: "early", starts_at: "2027-01-06T02:30:00+00:00", hackathon_setting: null, team_min: null })], NOW);
  expect(list.map((h) => h.slug)).toEqual(["early", "salt-hack"]);
  expect(list[0]).toMatchObject({ applyBy: null, team: null });
});

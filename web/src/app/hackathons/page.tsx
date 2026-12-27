import type { Metadata } from "next";
import Link from "next/link";
import { PageDrawn } from "@/components/site/drawn";
import { WinsList } from "@/features/guides/wins-list";
import { EventRow } from "@/features/hackathons/event-row";
import { drawnNow } from "@/lib/data";
import { closed, dayMonth, month, year } from "@/lib/hackathon-text";
import { type Hackathon, hackathons } from "@/lib/hackathons";
import "@/features/guides/guides.css";

/** "2026 and 2027", from what is on the list */
const years = (events: Hackathon[]) =>
  [...new Set(events.flatMap((e) => (e.starts ? [year(e.starts)] : [])))].join(
    " and ",
  );

export async function generateMetadata(): Promise<Metadata> {
  const { events } = await hackathons();
  return {
    title: `Upcoming hackathons in Kolkata${events.length ? `, ${years(events)}` : ""}`,
    description:
      "Student hackathons coming up in Kolkata and the rest of West Bengal: dates, venues, team sizes and application deadlines, checked daily.",
  };
}

export default async function HackathonsPage() {
  const { events, checkedAt, now } = await hackathons();
  const open = events.filter((e) => !closed(e, now)).length;
  const months = new Map<string, Hackathon[]>();
  for (const e of events) {
    const name = e.starts ? month(e.starts) : "Date to come";
    months.set(name, [...(months.get(name) ?? []), e]);
  }
  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          {checkedAt && (
            <p className="px-kick">
              <i aria-hidden />
              Checked {dayMonth(checkedAt)}
            </p>
          )}
          <h1>Upcoming hackathons in Kolkata</h1>
          <p className="px-lede">
            {events.length > 0
              ? `${events.length} in-person ${events.length === 1 ? "hackathon" : "hackathons"} coming up in Kolkata and the rest of West Bengal, ${open === events.length ? (open === 1 ? "and it is" : "all") : open || "none"} still taking applications. Dates come from the organisers’ own listings.`
              : "In-person hackathons in Kolkata and the rest of West Bengal, from the organisers’ own listings."}
          </p>
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-gd">
          <div className="min-w-0">
            {events.length === 0 && (
              <p className="px-gd-none">
                Nothing is announced right now. New ones show up here the day
                after they open on Devfolio or Unstop.
              </p>
            )}
            {[...months].map(([name, list]) => (
              <section key={name} className="px-hk-month">
                <h2>{name}</h2>
                <ul>
                  {list.map((e) => (
                    <EventRow key={e.slug} e={e} now={now} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <aside className="px-rail" aria-label="about hackathons">
            <section className="px-rcard">
              <h2>Won by TIU teams</h2>
              <WinsList />
            </section>
            <section className="px-rcard">
              <h2>Need a teammate?</h2>
              <p>
                See who at TIU is <Link href="/">building right now</Link>, and
                what they <Link href="/activity">shipped lately</Link>.
              </p>
            </section>
            <section className="px-rcard">
              <h2>Before you travel</h2>
              <p>
                Organisers change dates and venues. Check the hackathon’s own
                page before you book anything.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}

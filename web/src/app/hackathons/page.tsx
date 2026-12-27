import type { Metadata } from "next";
import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { PageDrawn } from "@/components/site/drawn";
import { WinsList } from "@/features/guides/wins-list";
import { asset } from "@/lib/base";
import { drawnNow, snapshot } from "@/lib/data";
import { type Hackathon, hackathons } from "@/lib/hackathons";
import "@/features/guides/guides.css";

const IST = "Asia/Kolkata";
const date = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: IST, ...o });
const day = (iso: string) => date(iso, { day: "numeric" });
const dayMonth = (iso: string) => date(iso, { day: "numeric", month: "short" });
const month = (iso: string) => date(iso, { month: "long", year: "numeric" });

/** "2026 and 2027", from what is on the list */
const years = (events: Hackathon[]) =>
  [...new Set(events.map((e) => date(e.starts, { year: "numeric" })))].join(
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
  const { events, checkedAt } = await hackathons();
  const now = Date.parse((await snapshot()).generatedAt);
  const months = new Map<string, Hackathon[]>();
  for (const e of events)
    months.set(month(e.starts), [...(months.get(month(e.starts)) ?? []), e]);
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
          <h1>Hackathons in Kolkata</h1>
          <p className="px-lede">
            {events.length > 0
              ? `${events.length} in-person ${events.length === 1 ? "hackathon" : "hackathons"} coming up in Kolkata and the rest of West Bengal, with dates from the organisers’ own Devfolio listings.`
              : "In-person hackathons in Kolkata and the rest of West Bengal, from the organisers’ own Devfolio listings."}
          </p>
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-gd">
          <div className="min-w-0">
            {events.length === 0 && (
              <p className="px-gd-none">
                Nothing is announced right now. New ones show up here the day
                after they open on Devfolio.
              </p>
            )}
            {[...months].map(([name, list]) => (
              <section key={name} className="px-hk-month">
                <h2>{name}</h2>
                <ul>
                  {list.map((e) => (
                    <Event key={e.slug} e={e} now={now} />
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

function Event({ e, now }: { e: Hackathon; now: number }) {
  const oneDay = dayMonth(e.starts) === dayMonth(e.ends);
  const closed = !!e.applyBy && Date.parse(e.applyBy) < now;
  const place = e.venue ? `${e.venue}, ${e.city}` : e.city;
  const [min, max] = e.team ?? [0, 0];
  return (
    <li className="px-hk">
      <time dateTime={e.starts} className="px-hk-day">
        <small>{date(e.starts, { month: "short" })}</small>
        <b>{day(e.starts)}</b>
      </time>
      <div className="px-hk-what">
        <h3>
          <a
            href={`https://${e.slug}.devfolio.co/`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {e.name}
            <PixelSprite name="external" size={12} />
          </a>
        </h3>
        <p>
          {oneDay
            ? dayMonth(e.starts)
            : `${month(e.starts) === month(e.ends) ? day(e.starts) : dayMonth(e.starts)} to ${dayMonth(e.ends)}`}
          , {place}
        </p>
      </div>
      {(e.applyBy || e.team || e.nearby) && (
        <ul className="px-hk-tags" aria-label="Details">
          {e.applyBy && (
            <Tag icon="clock">
              {closed
                ? "Applications closed"
                : `Apply by ${dayMonth(e.applyBy)}`}
            </Tag>
          )}
          {e.team && (
            <Tag icon="users">
              {min === max
                ? `Teams of ${max}`
                : min === 1
                  ? `Solo or up to ${max}`
                  : `Teams of ${min} to ${max}`}
            </Tag>
          )}
          {e.nearby && <Tag icon="home">Sector V, near campus</Tag>}
        </ul>
      )}
      {/* no `download`: a phone that can add an event offers to, instead of only saving the file */}
      <a
        className="px-btn dark px-hk-cal"
        href={asset(`/hackathons/${e.slug}/calendar.ics`)}
        aria-label={`Add to calendar: ${e.name}`}
      >
        <PixelMark name="event" size={18} />
        Add to calendar
      </a>
    </li>
  );
}

const Tag = ({
  icon,
  children,
}: {
  icon: SpriteName;
  children: React.ReactNode;
}) => (
  <li>
    <PixelSprite name={icon} size={12} />
    <span>{children}</span>
  </li>
);

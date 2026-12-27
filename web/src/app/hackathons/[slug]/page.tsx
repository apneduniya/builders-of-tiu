import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { PageDrawn } from "@/components/site/drawn";
import { JsonLd } from "@/components/site/json-ld";
import { WinsList } from "@/features/guides/wins-list";
import { AddToCalendar, EventRow } from "@/features/hackathons/event-row";
import { drawnNow } from "@/lib/data";
import {
  closed,
  dayMonth,
  days,
  inWords,
  over,
  pageOf,
  team,
  year,
} from "@/lib/hackathon-text";
import { type Hackathon, hackathons } from "@/lib/hackathons";
import { hackathonLd } from "@/lib/structured-data";
import "@/features/guides/guides.css";

// drawn when someone first asks for it, then again with each release (ADR 0015)
export const generateStaticParams = () => [];

type Params = { params: Promise<{ slug: string }> };

const find = async (slug: string) => {
  const all = await hackathons();
  const e = [...all.events, ...all.past].find((x) => x.slug === slug);
  return e ? { ...all, e } : null;
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const it = await find((await params).slug);
  if (!it) return {};
  const { e, now } = it;
  return {
    title: `${e.name}: ${[e.starts && `${days(e)} ${year(e.starts)}`, e.city].filter(Boolean).join(", ")}`,
    description: inWords(e, now),
    // one that is over stays for whoever has the link; search should send people to what is ahead
    robots: over(e, now) ? { index: false } : undefined,
  };
}

/** One hackathon: is it for me, where is it, and by when do I apply. A fact the organiser didn't give isn't there. */
export default async function HackathonPage({ params }: Params) {
  const it = await find((await params).slug);
  if (!it) notFound();
  const { e, events, checkedAt, now } = it;
  const done = over(e, now);
  const site = e.source ?? "Devfolio";
  const others = nearest(e, events);
  const map = e.venue
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address ?? `${e.venue}, ${e.city}, West Bengal`)}`
    : null;
  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      {!done && <JsonLd data={hackathonLd(e, now)} />}
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          {checkedAt && !done && (
            <p className="px-kick">
              <i aria-hidden />
              Checked on {site}, {dayMonth(checkedAt)}
            </p>
          )}
          <h1>{e.name}</h1>
          <p className="px-lede">{inWords(e, now)}</p>
          <div className="px-hk-go">
            {done ? (
              <Link className="px-btn dark" href="/hackathons">
                See what is coming up
              </Link>
            ) : (
              <>
                <a
                  className="px-btn dark"
                  href={pageOf(e)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {closed(e, now) ? `Open on ${site}` : `Apply on ${site}`}
                  <PixelSprite name="external" size={12} />
                </a>
                {e.starts && <AddToCalendar e={e} className="" />}
              </>
            )}
          </div>
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-gd">
          <div className="px-hk-doc min-w-0">
            <section className="px-sec" aria-labelledby="facts-title">
              <h2 id="facts-title">The details</h2>
              <dl className="px-hk-facts">
                <Fact icon="calendar" name="When">
                  {e.starts ? `${days(e)} ${year(e.starts)}` : "Not listed yet"}
                </Fact>
                {e.applyBy && (
                  <Fact icon="clock" name="Apply by">
                    {dayMonth(e.applyBy)} {year(e.applyBy)}
                  </Fact>
                )}
                {team(e) && (
                  <Fact icon="users" name="Team">
                    {team(e)}
                  </Fact>
                )}
                <Fact icon="home" name="Where" wide>
                  {e.address ?? e.venue ?? `${e.city}, West Bengal`}
                  {map && (
                    <a href={map} target="_blank" rel="noopener noreferrer">
                      Open in Google Maps
                      <LinkArrow out />
                    </a>
                  )}
                </Fact>
              </dl>
            </section>
            {others.length > 0 && (
              <section className="px-sec" aria-labelledby="others-title">
                <div className="px-sechead">
                  <h2 id="others-title">Also coming up</h2>
                  <span className="px-meta">
                    <Link href="/hackathons">
                      All hackathons
                      <LinkArrow />
                    </Link>
                  </span>
                </div>
                <ul className="px-hk-list">
                  {others.map((o) => (
                    <EventRow key={o.slug} e={o} now={now} />
                  ))}
                </ul>
              </section>
            )}
          </div>
          <aside className="px-rail" aria-label="about hackathons">
            <section className="px-rcard">
              <h2>Need a teammate?</h2>
              <p>
                See who at TIU is <Link href="/">building right now</Link>, and
                what they <Link href="/activity">shipped lately</Link>.
              </p>
            </section>
            <section className="px-rcard">
              <h2>Won by TIU teams</h2>
              <WinsList />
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

/** The three closest to it in time. */
function nearest(e: Hackathon, events: Hackathon[]) {
  const at = (x: Hackathon) => Date.parse(x.starts ?? x.applyBy ?? "") || 0;
  return events
    .filter((x) => x.slug !== e.slug)
    .sort((a, b) => Math.abs(at(a) - at(e)) - Math.abs(at(b) - at(e)))
    .slice(0, 3)
    .sort((a, b) => at(a) - at(b));
}

const Fact = ({
  icon,
  name,
  wide,
  children,
}: {
  icon: SpriteName;
  name: string;
  wide?: boolean;
  children: React.ReactNode;
}) => (
  <div className={wide ? "wide" : undefined}>
    <dt>
      <PixelSprite name={icon} size={18} />
      {name}
    </dt>
    <dd>{children}</dd>
  </div>
);

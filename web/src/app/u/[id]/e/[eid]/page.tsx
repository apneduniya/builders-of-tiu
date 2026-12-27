import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { PageDrawn } from "@/components/site/drawn";
import { NameMarks } from "@/components/site/name-marks";
import { Action, Links, sentence, what } from "@/features/activity/feed-row";
import { ShareEvent } from "@/features/activity/share-event";
import { drawnNow } from "@/lib/data";
import { feedEvent } from "@/lib/feed";
import "@/features/activity/activity.css";

// this heading alone is set in 500; its key words keep the site's 600 (activity.css)
const eventHeading = localFont({
  variable: "--font-event",
  src: "../../../../../fonts/BricolageGrotesque-500.woff2",
  weight: "500",
  adjustFontFallback: false,
  preload: false, // Next would load it on every page, not just this one
});

// One feed event's own page: where a shared link lands (spec: docs/specs/recent-activity.md, phase 3). Built for
// the 30-day feed plus the year-long archive behind it, so a link shared today still works next month.
// drawn when someone first asks for it, then kept until its data changes (ADR 0015)
export const generateStaticParams = () => [];

type Params = { params: Promise<{ id: string; eid: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id, eid } = await params;
  const e = await feedEvent(id, eid);
  if (!e) return {};
  return {
    title: sentence(e, false),
    // made to be shared: one line about one event is too little for a search result of its own
    robots: { index: false },
    description:
      e.text ??
      `${e.name} on Builders of TIU, ranked on public GitHub and LeetCode work.`,
  };
}

/** "Mon, 21 Dec 2026" */
const longDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export default async function EventPage({ params }: Params) {
  const { id, eid } = await params;
  const e = await feedEvent(id, eid);
  if (!e) notFound();
  const text = e.kind === "pr" ? null : e.text;
  return (
    <section className={`px-wrap ${eventHeading.variable}`}>
      <PageDrawn {...(await drawnNow())} />
      <div className="px-ev">
        <Link href={`/u/${e.person}`} className="px-ev-who">
          <Avatar
            id={e.person}
            name={e.name}
            has={e.avatar}
            size={48}
            className="px-av"
          />
          <span>
            <b>
              {e.name}
              <NameMarks claimed={e.claimed} level={e.personLevel} />
            </b>
            <small>See their profile</small>
          </span>
        </Link>
        <h1 className="px-ev-h">
          <span className="px-sr">{e.name} </span>
          <Action e={e} />
        </h1>
        {text && <p className="px-ev-text">{text}</p>}
        <Links e={e} />
        <div className="px-ev-foot">
          <time dateTime={e.date}>{longDay(e.date)}</time>
          <ShareEvent
            person={e.person}
            id={e.id}
            text={`${e.name} ${what(e)}`}
            labelled
          />
        </div>
        <p className="px-ev-more">
          <Link href="/activity">
            <PixelSprite name="zap" size={12} />
            What else TIU is building
          </Link>
        </p>
      </div>
    </section>
  );
}

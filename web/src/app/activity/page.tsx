import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageDrawn } from "@/components/site/drawn";
import { InlineScript } from "@/components/site/inline-script";
import { Updated } from "@/components/site/updated";
import { FeedDay } from "@/features/activity/feed-day";
import { FeedChips, FeedFilter } from "@/features/activity/feed-filter";
import { FeedMore, FeedMoreStatic } from "@/features/activity/feed-more";
import { FEED_KINDS, zeroCounts } from "@/features/activity/kinds";
import { asset } from "@/lib/base";
import { drawnNow, updatedAt } from "@/lib/data";
import { feedDays, feedItems } from "@/lib/feed";
import { byDay, upTo } from "@/lib/feed-pages";
import { feedKey, openEarly } from "@/lib/seen";

export const metadata: Metadata = {
  title: "What Techno India University students are building",
  description:
    "The latest from TIU coders: pull requests merged into other people's repos, new projects and launches, updated through the day.",
  // the RSS feed, for readers and bots that look for it
  alternates: {
    canonical: "./",
    types: { "application/rss+xml": "/activity.xml" },
  },
};

/** Applies ?kind= to the list before React loads, so a shared filtered link never shows every row first. */
const FILTER_EARLY = `(function(){var k=new URLSearchParams(location.search).get("kind");if(${JSON.stringify(FEED_KINDS)}.indexOf(k)<0&&!(k==="new"&&!document.querySelector(".px-fd-chips [data-fresh]").hidden))return;document.getElementById("feed-list").dataset.filter=k;document.querySelectorAll(".px-fd-chips [data-k]").forEach(function(b){var on=b.getAttribute("data-k")===k;b.classList.toggle("on",on);b.tagName==="BUTTON"?b.setAttribute("aria-pressed",String(on)):on?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current")})})()`;

export default async function Activity() {
  const items = await feedItems();
  const keys = items.map(feedKey);
  // the first step is HTML; the rest comes when someone asks for it (feed-more.tsx)
  const first = items.slice(0, upTo(items.length, 1));
  const last = first.at(-1);
  const zero = zeroCounts;
  const counts = zero(); // PRs counted one by one, so the chip agrees with "got 3 PRs merged"
  const rows = zero();
  for (const e of items) {
    counts[e.kind] += e.count;
    rows[e.kind]++;
  }
  const people = new Set(items.map((e) => e.person)).size;
  const n = await feedDays();

  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <p className="px-kick">
            <i aria-hidden />
            <span>
              <Updated at={await updatedAt()} />
            </span>
            <a href={asset("/activity.xml")} type="application/rss+xml">
              RSS
            </a>
          </p>
          <h1>What TIU is building</h1>
          <p className="px-lede">
            Merged pull requests, new projects, live launches, level ups and
            milestones from {people} {people === 1 ? "student" : "students"} in
            the last {n} days.
          </p>
        </div>
      </section>
      <section className="px-wrap" aria-labelledby="feed-h">
        <h2 id="feed-h" className="px-sr">
          Activity, newest first
        </h2>
        <div className="px-fd-page">
          <div className="min-w-0">
            {/* the fallback is the same chips, so a shared ?kind= link has them from the first paint */}
            <Suspense fallback={<FeedChips counts={counts} pick={null} />}>
              <FeedFilter counts={counts} rows={rows} keys={keys} />
            </Suspense>
            <InlineScript code={openEarly.choices(keys)} />
            {items.length ? (
              <div
                id="feed-list"
                className="px-fd-days"
                // set before hydration by the script below, from ?kind=
                suppressHydrationWarning
              >
                {byDay(first).map((d) => (
                  <FeedDay key={d.date} {...d} data-first />
                ))}
                {last && first.length < items.length && (
                  <Suspense fallback={<FeedMoreStatic total={items.length} />}>
                    <FeedMore
                      last={{ key: feedKey(last), date: last.date }}
                      total={items.length}
                      rows={rows}
                    />
                  </Suspense>
                )}
              </div>
            ) : null}
            {items.length ? (
              <InlineScript code={`${openEarly.rows};${FILTER_EARLY}`} />
            ) : (
              <p className="px-fd-empty">
                Nothing in the last {n} days yet. The feed fills in with the
                next update.
              </p>
            )}
          </div>
          <aside className="px-rail" aria-label="about this feed">
            <section className="px-rcard">
              <h2>What makes the feed</h2>
              <p>
                Work that already counts on the board, from public repos, and
                newly claimed profiles:
              </p>
              <ul className="px-fd-rules">
                <li>
                  Merged PRs: merged by someone else into a repo you don&apos;t
                  own
                </li>
                <li>Shipped: a new project with a live link</li>
                <li>
                  New projects: 5+ commits over at least 24 hours, not a
                  tutorial clone
                </li>
                <li>
                  Level ups and milestones: the first time someone reaches a
                  level, a LeetCode count or rating, or a star count
                </li>
                <li>
                  Claimed profiles: the owner signed in with GitHub; shown
                  within minutes
                </li>
              </ul>
              <p className="px-more-l">
                <Link href="/method">How ranking works</Link>
              </p>
            </section>
            <section className="px-rcard">
              <h2>Not showing up?</h2>
              <p>
                The feed reads the same public data as the board, so new work
                usually shows up in a few minutes.
              </p>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}

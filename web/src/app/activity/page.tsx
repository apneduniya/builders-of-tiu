import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InlineScript } from "@/components/site/inline-script";
import { FeedChips, FeedFilter } from "@/features/activity/feed-filter";
import { FeedRow } from "@/features/activity/feed-row";
import { FEED_KINDS, zeroCounts } from "@/features/activity/kinds";
import { snapshot } from "@/lib/data";
import { type FeedItem, feedDays, feedItems } from "@/lib/feed";

export const metadata: Metadata = {
  title: "Activity",
  description:
    "What TIU students are building: pull requests merged into other people's repos, new projects and launches, from the daily update.",
  // the RSS feed, for readers and bots that look for it
  alternates: {
    canonical: "./",
    types: { "application/rss+xml": "/activity.xml" },
  },
};

/** Applies ?kind= to the list before React loads, so a shared filtered link never shows every row first. */
const FILTER_EARLY = `(function(){var k=new URLSearchParams(location.search).get("kind");if(${JSON.stringify(FEED_KINDS)}.indexOf(k)<0)return;document.getElementById("feed-list").dataset.filter=k;document.querySelectorAll(".px-fd-chips [data-k]").forEach(function(b){var on=b.getAttribute("data-k")===k;b.classList.toggle("on",on);b.tagName==="BUTTON"?b.setAttribute("aria-pressed",String(on)):on?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current")})})()`;

/** "Mon 21 Dec" */
function dayLabel(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export default function Activity() {
  const items = feedItems();
  const days = new Map<string, FeedItem[]>();
  for (const e of items) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  const zero = zeroCounts;
  const counts = zero(); // PRs counted one by one, so the chip agrees with "got 3 PRs merged"
  const rows = zero();
  for (const e of items) {
    counts[e.kind] += e.count;
    rows[e.kind]++;
  }
  const people = new Set(items.map((e) => e.person)).size;
  const updated = new Date(snapshot().generatedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  const n = feedDays();

  return (
    <>
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <p className="px-kick">
            <i aria-hidden />
            Updated {updated}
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
            <Suspense fallback={<FeedChips counts={counts} kind={null} />}>
              <FeedFilter counts={counts} rows={rows} />
            </Suspense>
            {items.length ? (
              <div
                id="feed-list"
                className="px-fd-days"
                // set before hydration by the script below, from ?kind=
                suppressHydrationWarning
              >
                {[...days].map(([date, list]) => (
                  // a div, not a section: thirty date landmarks would bury the page's real ones
                  <div key={date} className="px-fd-day">
                    <h3>
                      <time dateTime={date}>{dayLabel(date)}</time>
                    </h3>
                    <ul className="px-fd">
                      {list.map((e) => (
                        <FeedRow key={e.id} e={e} date={false} />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}
            {items.length ? (
              <InlineScript code={FILTER_EARLY} />
            ) : (
              <p className="px-fd-empty">
                Nothing in the last {n} days yet. The feed fills in with the
                next daily update.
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
                  New projects: 5+ commits over more than one day, not a
                  tutorial clone
                </li>
                <li>
                  Level ups and milestones: the first time someone reaches a
                  level, a LeetCode count or rating, or a star count
                </li>
                <li>
                  Claimed profiles: the owner signed in with GitHub; shown
                  within the hour
                </li>
              </ul>
              <p className="px-more-l">
                <Link href="/method">How ranking works</Link>
              </p>
            </section>
            <section className="px-rcard">
              <h2>Not showing up?</h2>
              <p>
                The feed reads the same public data as the board, once a day, so
                new work appears the morning after.
              </p>
              {/* opt-outs are by hand (the board switch was removed on 18 Dec 2026) */}
              <p>
                Rather not be listed? Message{" "}
                <a
                  href="https://github.com/apneduniya"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Adarsh Gupta
                </a>{" "}
                to be taken off the board and this feed.
              </p>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}

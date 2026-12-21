import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FeedFilter } from "@/features/activity/feed-filter";
import { FeedRow } from "@/features/activity/feed-row";
import { CLAIMS } from "@/lib/claims";
import { snapshot } from "@/lib/data";
import { type FeedItem, type FeedKind, feedDays, feedItems } from "@/lib/feed";

export const metadata: Metadata = {
  title: "Activity",
  description:
    "What TIU students shipped lately: pull requests merged into other people's repos, new projects and launches, from the daily update.",
};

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
  const zero = (): Record<FeedKind, number> => ({
    pr: 0,
    shipped: 0,
    started: 0,
    claimed: 0,
  });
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
          <h1>What TIU shipped</h1>
          <p className="px-lede">
            Pull requests merged into other people&apos;s repos, new projects
            and launches by {people} {people === 1 ? "student" : "students"} in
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
            <Suspense>
              <FeedFilter counts={counts} rows={rows} />
            </Suspense>
            {items.length ? (
              <div id="feed-list" className="px-fd-days">
                {[...days].map(([date, list]) => (
                  <section
                    key={date}
                    className="px-fd-day"
                    aria-labelledby={`d-${date}`}
                  >
                    <h3 id={`d-${date}`}>
                      <time dateTime={date}>{dayLabel(date)}</time>
                    </h3>
                    <ul className="px-fd">
                      {list.map((e) => (
                        <FeedRow key={e.id} e={e} date={false} />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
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
                Only work that already counts on the board, from public repos:
              </p>
              <ul className="px-fd-rules">
                <li>PRs someone else merged, into a repo you don&apos;t own</li>
                <li>
                  New projects that pass the project filter: 5+ commits over
                  more than one day, not a tutorial clone
                </li>
                <li>Shipped means the repo has a live link</li>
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
                {CLAIMS &&
                  " To leave the board and this feed, claim your profile and hide it."}
              </p>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}

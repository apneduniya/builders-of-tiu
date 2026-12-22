import Link from "next/link";
import { feedHighlights } from "@/lib/feed";
import { FeedRow } from "./feed-row";

/** "Lately at TIU": the board's side card. The newest work, one row per person; the rest is on /activity. */
export function FeedCard() {
  const items = feedHighlights(6);
  if (!items.length) return null;
  return (
    <section className="px-rcard has-cat" aria-labelledby="feed-title">
      {/* a pixel cat asleep on the card's top rule (activity.css .px-cat) */}
      <figure className="px-cat" aria-hidden="true">
        <span className="px-zz">z</span>
        <span className="px-zz">z</span>
        <span className="px-zz">z</span>
        {/* biome-ignore lint/performance/noImgElement: a tiny static pixel sprite, no resizing needed */}
        <img
          src="/art/cat.webp"
          alt=""
          width={600}
          height={324}
          loading="lazy"
          draggable={false}
        />
      </figure>
      <h2 id="feed-title">Lately at TIU</h2>
      <p>New work, level ups and milestones, from the daily update.</p>
      <ul className="px-fd compact">
        {items.map((e) => (
          <FeedRow key={e.id} e={e} />
        ))}
      </ul>
      <p className="px-more-l">
        <Link href="/activity">All activity</Link>
      </p>
    </section>
  );
}

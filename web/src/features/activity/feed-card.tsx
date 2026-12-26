import Link from "next/link";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { SleepingCat } from "@/components/pixel/sleeping-cat";
import { feedHighlights } from "@/lib/feed";
import { FeedRow } from "./feed-row";

/** "Lately at TIU": the board's side card. The newest events, one row per person; the rest is on /activity. */
export async function FeedCard() {
  const items = await feedHighlights(6);
  if (!items.length) return null;
  return (
    <section className="px-rcard has-cat" aria-labelledby="feed-title">
      <SleepingCat />
      <h2 id="feed-title">Lately at TIU</h2>
      <p>New work, level ups, milestones and newly claimed profiles.</p>
      <ul className="px-fd compact">
        {items.map((e) => (
          <FeedRow key={e.id} e={e} />
        ))}
      </ul>
      <p className="px-more-l">
        <Link href="/activity">
          All activity
          <LinkArrow />
        </Link>
      </p>
    </section>
  );
}

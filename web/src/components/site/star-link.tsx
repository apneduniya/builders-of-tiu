import { ICONS } from "@/components/pixel/icons-data";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { PixelSprite } from "@/components/pixel/sprite";
import { FIRST_ISSUES, REPO, starCount } from "@/lib/stars";
import "./star-link.css";

// the inside of the star glyph, on its own grid
const INSIDE =
  "M11 3h2v4h-2zM9 7h6v2h-6zM3 9h18v2h-18zM5 11h14v2h-14zM7 13h10v3h-10zM5 16h5v2h-5zM14 16h5v2h-5zM5 18h3v2h-3zM16 18h3v2h-3z";

/** The outlined star GitHub shows before you press; it fills with gold when the link around it is pointed at. */
export function Star({ size }: { size: 18 | 24 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className="px-star-i"
    >
      <path className="in" d={INSIDE} />
      <path fill="currentColor" d={ICONS.star} />
    </svg>
  );
}

const label = (stars: number | null) =>
  starCount(stars)
    ? `Star this open source site on GitHub, ${starCount(stars)} stars`
    : "Star this open source site on GitHub";

/**
 * The header's way to the source (Adarsh, 24 Dec 2026), after shadcn, Supabase and 8bitcn: beside the main button and
 * quieter than it. It carries a star, not GitHub's cat, because Connect GitHub next to it already does. The referrer is
 * sent, so GitHub's traffic page can say who came from here.
 */
export function StarLink({ stars }: { stars: number | null }) {
  return (
    <a
      href={REPO}
      target="_blank"
      rel="noopener"
      className="px-star"
      aria-label={label(stars)}
      title="Star this site on GitHub"
    >
      <Star size={18} />
      <span>{starCount(stars) ?? "Star"}</span>
    </a>
  );
}

/** For people who read to the end of a board, and for phones, where the header has no room for the star. */
export function OpenSourceCard({ stars }: { stars: number | null }) {
  const count = starCount(stars);
  return (
    <section className="px-rcard" aria-labelledby="open-source-title">
      <h2 id="open-source-title">This site is open source</h2>
      <p>
        Found a bug, or a rule you’d change? Send a fix. Merged code counts on
        your own score.
      </p>
      <a href={REPO} target="_blank" rel="noopener" className="px-repo">
        <PixelSprite name="github" size={24} />
        <span>Star on GitHub</span>{" "}
        <i>
          {count && (
            <b>
              {count}
              <span className="px-sr"> stars</span>
            </b>
          )}
          <Star size={18} />
        </i>
      </a>
      <p className="px-more-l">
        <a href={FIRST_ISSUES} target="_blank" rel="noopener">
          Pick a first issue
          <LinkArrow out />
        </a>
      </p>
    </section>
  );
}

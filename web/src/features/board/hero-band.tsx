import Link from "next/link";
import type { ReactNode } from "react";
import { river } from "@/components/pixel/river-bundle";
import { RiverSky } from "@/components/pixel/river-sky";
import { PHASE_SCRIPT } from "@/components/pixel/sky-script";
import { Avatar } from "@/components/site/avatar";
import { bq1, displayName } from "@/lib/format";
import type { Row } from "@/lib/types";

/**
 * The board's opening, full width and behind the header: the river at Kolkata, drawn and moving (`RiverSky`). Title and
 * subtitle sit on the sky at the left; the top three stand small on brick plinths on the ghat at the right; the scene ends
 * in a pixel edge that dissolves into the page. The markup is in rank order (screen readers and Tab go 1, 2, 3); CSS
 * stands them 2, 1, 3.
 */
export function HeroBand({
  status,
  title,
  lede,
  after,
  top,
  label,
}: {
  /** when the board was last updated; sits under the subtitle, so the title leads */
  status: ReactNode;
  title: ReactNode;
  lede: ReactNode;
  after?: ReactNode;
  top: Row[];
  label: string;
}) {
  const scene = river();
  return (
    <section className="px-sky" suppressHydrationWarning>
      {/* for a pinned moment (?sky=), sets light text before first paint, so text and sky agree from the start */}
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed inline script, no user input
        dangerouslySetInnerHTML={{ __html: PHASE_SCRIPT }}
      />
      <RiverSky src={scene.src} />
      <div className="px-wrap px-sky-in">
        <div className="px-sky-text">
          <h1>{title}</h1>
          <p className="px-lede">{lede}</p>
          <p className="px-kick">{status}</p>
          {after}
        </div>
        {top.length >= 3 && (
          <ol className="px-figs" aria-label={label}>
            {top.slice(0, 3).map((r, i) => (
              <li key={r.id} data-place={i + 1}>
                <Link prefetch={false} href={`/u/${r.id}`}>
                  <Avatar
                    id={r.id}
                    name={r.name}
                    has={r.avatar}
                    size={i === 0 ? 48 : 40}
                    className="px-pav"
                    priority
                  />
                  <span className="plq">
                    <span className="nm">{displayName(r.name)}</span>
                    <span className="bq">
                      <span className="px-sr">rank {r.rank}, </span>
                      {/* the unit shows on phones, where the board's "BQ" heading is below the fold */}
                      <span className="u">BQ </span>
                      {bq1(r.bq)}
                    </span>
                  </span>
                </Link>
                <span className="blk" aria-hidden>
                  {i + 1}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {/* last, once everything it measures is in place: starts the scene without waiting for React */}
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: our own script, bundled at build time, no user input
        dangerouslySetInnerHTML={{ __html: scene.inline }}
      />
    </section>
  );
}

/** A number inside a sentence: set as data (Geist Mono), never as decoration. */
export const Num = ({ children }: { children: ReactNode }) => (
  <b className="px-num">{children}</b>
);

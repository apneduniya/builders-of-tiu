import type { ReactNode } from "react";
import { river } from "@/components/pixel/river-bundle";
import { RiverSky } from "@/components/pixel/river-sky";
import { PHASE_SCRIPT } from "@/components/pixel/sky-script";
import { InlineScript } from "@/components/site/inline-script";
import type { BoardId, Row } from "@/lib/types";
import { Podium } from "./podium";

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
  board,
}: {
  /** when the board was last updated; sits under the subtitle, so the title leads */
  status: ReactNode;
  title: ReactNode;
  lede: ReactNode;
  after?: ReactNode;
  top: Row[];
  label: string;
  board: BoardId;
}) {
  const scene = river();
  return (
    <section className="px-sky" suppressHydrationWarning>
      {/* for a pinned moment (?sky=), sets light text before first paint, so text and sky agree from the start */}
      <InlineScript code={PHASE_SCRIPT} />
      <RiverSky src={scene.src} />
      <div className="px-wrap px-sky-in">
        <div className="px-sky-text">
          <h1>{title}</h1>
          <p className="px-lede">{lede}</p>
          <p className="px-kick">{status}</p>
          {after}
        </div>
        {top.length >= 3 && (
          <Podium
            top={top.slice(0, 3)}
            label={label}
            fresh={board === "github"}
          />
        )}
      </div>
      {/* last, once everything it measures is in place: starts the scene without waiting for React */}
      <InlineScript code={scene.inline} />
    </section>
  );
}

/** A number inside a sentence: set as data (Geist Mono), never as decoration. */
export const Num = ({ children }: { children: ReactNode }) => (
  <b className="px-num">{children}</b>
);

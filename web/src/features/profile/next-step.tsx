import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import type { Tip } from "@/lib/advice";

/**
 * The one thing to do next, on the same plate as the header's search: the step on white, what it earns on the ink end.
 * Under the drawing of the board it is the ground this person's photo stands on.
 */
export function NextStep({
  tip,
  gain,
}: {
  tip: Tip;
  /** where the step takes them: a rank, or their BQ when no fair amount moves the rank */
  gain: { what: string; from: string; to: string; note: string } | null;
}) {
  return (
    <section className="px-step" aria-labelledby="step-title">
      <div className="do">
        <small>Next step</small>
        <h2 id="step-title">
          <PartIcon part={tip.part.key} size={36} />
          <span>{tip.step}</span>
        </h2>
        <p>{tip.text}</p>
      </div>
      {gain && (
        <div className="get">
          <small>With {gain.what}</small>
          <span className="mv">
            {gain.from}
            <PixelSprite name="arrowRight" size={24} />
            <span className="px-sr"> to </span>
            <em>{gain.to}</em>
          </span>
          <small>{gain.note}</small>
        </div>
      )}
    </section>
  );
}

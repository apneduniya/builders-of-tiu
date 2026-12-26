import { PixelSprite } from "./sprite";

/**
 * The arrow after a text link, and its direction is the message: right for "more of this, on this site", up and
 * out for "opens another site". Which links get one: DESIGN.md, "An arrow has to say something".
 */
export function LinkArrow({ out }: { out?: boolean }) {
  return (
    <>
      <PixelSprite
        name={out ? "external" : "arrowRight"}
        size={out ? 12 : 18}
        className={out ? "px-la out" : "px-la"}
      />
      {out && <span className="px-sr"> (opens in a new tab)</span>}
    </>
  );
}

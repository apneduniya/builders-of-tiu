import { BRAND as MARKS } from "@/components/pixel/brand-data";
import { EMBLEMS } from "@/components/pixel/emblems-data";
import type { Level } from "@/lib/types";
import { Img, INK, image, layersUrl, svgUrl } from "./card";

/** Shown at 260 by 60 in a README (lib/badge.ts), drawn at twice that. */
const W = 520;
const H = 120;
/** one cell of the frame */
const C = 4;

/** A small brass-plate version of the share image: the site's ink frame with cut corners, their level's emblem on its
 *  tablet, one line about them, and whose board it is. White inside, so it holds on GitHub's light and dark pages. */
export function badgeImage(line: string, level: Level) {
  const frame = svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" shape-rendering="crispEdges"><path fill="${INK}" d="M${C} 0H${W - C}V${C}H${W}V${H - C}H${W - C}V${H}H${C}V${H - C}H0V${C}H${C}z"/><path fill="#fff" d="M${C} ${C}H${W - C}V${H - C}H${C}z"/></svg>`,
  );
  return image(
    <div
      style={{
        width: W,
        height: H,
        display: "flex",
        alignItems: "center",
        backgroundImage: `url(${frame})`,
        backgroundSize: `${W}px ${H}px`,
        fontFamily: "General Sans",
        color: INK,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 80,
          height: 80,
          marginLeft: 20,
          background: "#f2ebdc",
          border: `${C}px solid #c2aa8c`,
        }}
      >
        <Img src={layersUrl(EMBLEMS[level].lg, 16)} w={64} />
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginLeft: 20,
          gap: 6,
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage Grotesque",
            // "#50 at TIU on LeetCode" is the longest
            fontSize: line.length > 20 ? 34 : 38,
            fontWeight: 600,
            letterSpacing: -1.2,
            lineHeight: 1,
          }}
        >
          {line}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 24,
            fontWeight: 500,
            lineHeight: 1,
          }}
        >
          <Img src={layersUrl(MARKS.logo, 12)} w={24} />
          Builders of TIU
        </div>
      </div>
    </div>,
    { width: W, height: H },
  );
}

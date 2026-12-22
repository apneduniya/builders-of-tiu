import { ImageResponse } from "next/og";
import {
  framedPhoto,
  INK,
  ogFonts,
  PAD,
  PODIUM,
  riverPng,
  Scene,
  Wordmark,
} from "@/features/og/card";
import { rows, snapshot } from "@/lib/data";
import { bq1, displayName } from "@/lib/format";

export const alt =
  "Where TIU ships. Techno India University students, ranked on real work, on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// The board's own opening as a picture: the hero's title on the river, today's top three on their plinths.
export default async function Image() {
  const n = snapshot().board.counts.rankedGithub;
  const top = rows("github").slice(0, 3);
  const [bg, ...photos] = await Promise.all([
    riverPng("podium"),
    ...top.map((r, i) => framedPhoto(r.id, r.avatar, PODIUM[i].photo)),
  ]);
  return new ImageResponse(
    <Scene bg={bg}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: PAD,
          top: 48,
        }}
      >
        <Wordmark />
        <div
          style={{
            display: "flex",
            marginTop: 36,
            fontFamily: "Bricolage Grotesque",
            fontSize: 116,
            fontWeight: 600,
            letterSpacing: -4,
            lineHeight: 1,
          }}
        >
          Where TIU ships.
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 20,
            fontSize: 32,
            lineHeight: 1.35,
            letterSpacing: -0.3,
          }}
        >
          <span>{`${n} Techno India University`}</span>
          <span>students, ranked on real work.</span>
        </div>
      </div>
      {top.map((r, i) => {
        const at = PODIUM[i];
        return (
          <div
            key={r.id}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-end",
              position: "absolute",
              left: at.left,
              top: at.top - 160,
              width: 168,
              height: 152,
            }}
          >
            {/* biome-ignore lint/performance/noImgElement: Satori renders <img> */}
            <img src={photos[i]} width={at.photo} height={at.photo} alt="" />
            <div
              style={{
                display: "flex",
                marginTop: 8,
                border: `2px solid ${INK}`,
                background: "#ffffff",
                fontSize: 17,
                lineHeight: 1.2,
                fontWeight: 600,
                letterSpacing: -0.3,
              }}
            >
              <div
                style={{
                  display: "block",
                  maxWidth: 124,
                  padding: "4px 7px",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                }}
              >
                {displayName(r.name)}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "4px 7px",
                  background: INK,
                  color: "#ffffff",
                }}
              >
                {bq1(r.bq)}
              </div>
            </div>
          </div>
        );
      })}
    </Scene>,
    { ...size, fonts: await ogFonts() },
  );
}

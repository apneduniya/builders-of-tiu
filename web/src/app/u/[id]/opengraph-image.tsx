import { ImageResponse } from "next/og";
import {
  framedPhoto,
  OnPlinth,
  ogFonts,
  PAD,
  riverPng,
  Scene,
  Wordmark,
} from "@/features/og/card";
import { people, person, snapshot } from "@/lib/data";
import { bq1, displayName } from "@/lib/format";
import { LEVEL_NAME } from "@/lib/levels";

export const alt = "Level, score and rank on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

// The WhatsApp preview for /u/<id>, on the board's river: the name, BQ and rank on the sky, and the person on a plinth
// of their own with their level's emblem in the brick, so it's worth sharing at every level, not only the top.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const p = person((await params).id);
  const s = snapshot();
  if (!p) return new Response("not found", { status: 404 });
  const b = p.gh ?? p.lc;
  const of = p.gh ? s.board.counts.rankedGithub : s.board.counts.rankedLeetcode;
  const [photo, bg] = await Promise.all([
    framedPhoto(p.id, p.avatar, 184),
    riverPng("stand"),
  ]);
  const best = b?.parts
    .filter((x) => x.key !== "tenure" && x.max > 0 && x.points > 0)
    .sort((x, y) => y.points / y.max - x.points / x.max || y.max - x.max)[0];
  const name = displayName(p.name);
  return new ImageResponse(
    <Scene bg={bg}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: PAD,
          top: 48,
          width: 820,
        }}
      >
        <Wordmark />
        <div
          style={{
            display: "block",
            marginTop: 26,
            fontFamily: "Bricolage Grotesque",
            // one line whatever the name: long ones step down, then end in an ellipsis
            fontSize: name.length > 24 ? 50 : name.length > 17 ? 62 : 76,
            fontWeight: 600,
            letterSpacing: -2,
            lineHeight: 1.15,
            overflow: "hidden",
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
          }}
        >
          {name}
        </div>
        {b && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: 28,
              marginTop: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "Bricolage Grotesque",
                fontSize: 164,
                fontWeight: 600,
                letterSpacing: -3,
                lineHeight: 0.8,
              }}
            >
              {bq1(b.bq)}
            </div>
            <div
              style={{
                display: "flex",
                marginLeft: -22,
                paddingBottom: 10,
                fontSize: 40,
                lineHeight: 0.8,
              }}
            >
              /10
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 30,
                lineHeight: 1.3,
                letterSpacing: -0.3,
              }}
            >
              <span style={{ fontSize: 40, fontWeight: 600 }}>
                {b.rank ? `#${b.rank} of ${of}` : "Not ranked yet"}
              </span>
              <span>{`${LEVEL_NAME[b.level]} on ${p.gh ? "GitHub" : "LeetCode"}`}</span>
            </div>
          </div>
        )}
        <div
          style={{
            display: "flex",
            marginTop: 26,
            fontSize: 28,
            letterSpacing: -0.3,
          }}
        >
          {best
            ? `Best at ${best.label.toLowerCase()}, ${best.points} of ${best.max} points`
            : "Just getting started"}
        </div>
      </div>
      <OnPlinth photo={photo} level={b?.level} />
    </Scene>,
    { ...size, fonts: await ogFonts() },
  );
}

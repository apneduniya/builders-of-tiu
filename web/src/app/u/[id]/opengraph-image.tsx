import {
  OnPlinth,
  PAD,
  photoUrl,
  riverPng,
  Scene,
  shareImage,
  Wordmark,
} from "@/features/og/card";
import { everyone, person, snapshot } from "@/lib/data";
import { bq1, displayName } from "@/lib/format";
import { LEVEL_NAME } from "@/lib/levels";

export const alt = "Level, score and rank on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
// drawn when someone first asks for it, then kept until its data changes (ADR 0015)
export const generateStaticParams = () => [];

// The WhatsApp preview for /u/<id>, on the board's river: the name, BQ and rank on the sky, and the person on a plinth
// of their own with their level's emblem in the brick, so it's worth sharing at every level, not only the top.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const p = await person((await params).id);
  const s = await snapshot();
  if (!p) return new Response("not found", { status: 404 });
  const b = p.gh ?? p.lc;
  const of = p.gh ? s.board.counts.rankedGithub : s.board.counts.rankedLeetcode;
  const [photo, bg] = await Promise.all([
    photoUrl(p.id, p.avatar),
    riverPng("stand"),
  ]);
  // the board's own line on what they stand out for
  const why =
    (await everyone(p.gh ? "github" : "leetcode")).find((r) => r.id === p.id)
      ?.why ?? "Just getting started";
  // people send this to friends, so it only says what they'd be glad to: a newcomer's has no score, rank or week count
  const fresh = !b || b.level === "newcomer";
  const line =
    fresh && why.startsWith("Built in public") ? "Building in public" : why;
  const name = displayName(p.name);
  return shareImage(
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
            fontSize:
              (name.length > 24 ? 50 : name.length > 17 ? 62 : 76) *
              (fresh ? 1.25 : 1),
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
        {b && fresh && (
          <div
            style={{
              display: "flex",
              marginTop: 22,
              fontSize: 44,
              fontWeight: 600,
              letterSpacing: -0.8,
            }}
          >
            {`${LEVEL_NAME[b.level]} on ${p.gh ? "GitHub" : "LeetCode"}`}
          </div>
        )}
        {b && !fresh && (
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
              {b.rank && (
                <span style={{ fontSize: 40, fontWeight: 600 }}>
                  {`#${b.rank} of ${of}`}
                </span>
              )}
              <span>{`${LEVEL_NAME[b.level]} on ${p.gh ? "GitHub" : "LeetCode"}`}</span>
            </div>
          </div>
        )}
        <div
          style={{
            display: "flex",
            marginTop: fresh ? 14 : 26,
            fontSize: fresh ? 32 : 28,
            letterSpacing: -0.3,
          }}
        >
          {line}
        </div>
      </div>
      <OnPlinth photo={photo} level={b?.level} />
    </Scene>,
  );
}

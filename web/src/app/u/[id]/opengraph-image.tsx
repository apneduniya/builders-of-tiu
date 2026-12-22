import { ImageResponse } from "next/og";
import {
  avatarPng,
  fallbackBg,
  hillsPng,
  INK,
  LINE,
  MUTED,
  ogFonts,
} from "@/features/og/card";
import { people, person, snapshot } from "@/lib/data";
import { LEVEL_NAME, LEVEL_TINT, topPct } from "@/lib/levels";

export const alt = "Level, score and rank on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

// The WhatsApp preview for /u/<id>: a white card on the pixel hills, led by level, bq, rank and "best at",
// so it's worth sharing at every level, not only the top (design/prototypes/strategy/STRATEGY.md).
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
  const [img, bg] = await Promise.all([avatarPng(p.id, p.avatar), hillsPng()]);
  const best = b?.parts
    .filter((x) => x.key !== "tenure" && x.max > 0 && x.points > 0)
    .sort((x, y) => y.points / y.max - x.points / x.max || y.max - x.max)[0];
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        backgroundImage: `url(${bg})`,
        backgroundSize: "1200px 630px",
        fontFamily: "General Sans",
        color: INK,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          margin: 56,
          width: 660,
          padding: 48,
          borderRadius: 36,
          background: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {img ? (
            // biome-ignore lint/performance/noImgElement: Satori renders <img>
            <img
              src={img}
              width={76}
              height={76}
              style={{ borderRadius: 18 }}
              alt=""
            />
          ) : (
            <div
              style={{
                width: 76,
                height: 76,
                borderRadius: 18,
                display: "flex",
                backgroundImage: fallbackBg(p.id),
              }}
            />
          )}
          <div
            style={{ display: "flex", flexDirection: "column", minWidth: 0 }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "Bricolage Grotesque",
                fontSize: 34,
                fontWeight: 600,
                letterSpacing: -1,
              }}
            >
              {p.name}
            </div>
            <div style={{ display: "flex", fontSize: 20, color: MUTED }}>
              {`@${p.github ?? p.leetcode} · techno india university`}
            </div>
          </div>
        </div>
        {b && (
          <div style={{ display: "flex", marginTop: "auto" }}>
            <div
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: 999,
                background: LEVEL_TINT[b.level],
                fontSize: 24,
                fontWeight: 600,
              }}
            >
              {LEVEL_NAME[b.level]}
            </div>
          </div>
        )}
        {b && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: 28,
              marginTop: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "Bricolage Grotesque",
                fontSize: 168,
                fontWeight: 600,
                letterSpacing: -5,
                lineHeight: 0.8,
              }}
            >
              {b.bq.toFixed(1)}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                paddingBottom: 6,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 36,
                  fontWeight: 500,
                  letterSpacing: -1,
                }}
              >
                {b.rank ? `#${b.rank} of ${of}` : "unranked"}
              </div>
              <div style={{ display: "flex", fontSize: 22, color: MUTED }}>
                {b.rank
                  ? `top ${topPct(b.rank, of)}% at tiu`
                  : "not ranked yet"}
              </div>
            </div>
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 26,
            paddingTop: 20,
            borderTop: `2px solid ${LINE}`,
            fontSize: 22,
          }}
        >
          <div style={{ display: "flex" }}>
            {best
              ? `best at ${best.label.toLowerCase()} · ${best.points} of ${best.max}`
              : "just getting started"}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Bricolage Grotesque",
              fontWeight: 600,
            }}
          >
            builders of tiu
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}

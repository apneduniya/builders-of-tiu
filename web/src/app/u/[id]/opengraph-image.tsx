import { ImageResponse } from "next/og";
import {
  avatarPng,
  BRAND,
  fallbackBg,
  INK,
  LINE,
  MUTED,
  ogFonts,
  SHADES,
} from "@/features/og/card";
import { people, person, snapshot } from "@/lib/data";

export const alt = "Rank and score on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const p = person((await params).id);
  const s = snapshot();
  if (!p) return new Response("not found", { status: 404 });
  const board = p.gh ?? p.lc;
  const isGh = !!p.gh;
  const of = isGh ? s.board.counts.rankedGithub : s.board.counts.rankedLeetcode;
  const img = await avatarPng(p.id, p.avatar);
  const first = board?.rank === 1;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#fafafa",
        padding: 48,
        fontFamily: "Geist",
      }}
    >
      <div
        style={{
          display: "flex",
          flex: 1,
          background: "#ffffff",
          border: `2px solid ${LINE}`,
          borderRadius: 32,
          padding: 56,
          gap: 56,
          alignItems: "center",
        }}
      >
        {img ? (
          // biome-ignore lint/performance/noImgElement: Satori renders <img>
          <img
            src={img}
            width={240}
            height={240}
            style={{
              borderRadius: 999,
              border: first ? `8px solid ${BRAND}` : `2px solid ${LINE}`,
            }}
            alt=""
          />
        ) : (
          <div
            style={{
              width: 240,
              height: 240,
              borderRadius: 999,
              display: "flex",
              backgroundImage: fallbackBg(p.id),
            }}
          />
        )}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 58,
              fontWeight: 600,
              letterSpacing: -2,
              color: INK,
              lineHeight: 1.05,
            }}
          >
            {p.name}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: MUTED,
              marginTop: 12,
            }}
          >
            {`@${p.github ?? p.leetcode} · Techno India University`}
          </div>
          {board && (
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 28,
                marginTop: 44,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontFamily: "Geist Mono",
                  fontSize: 112,
                  letterSpacing: -6,
                  lineHeight: 0.9,
                  color: first ? BRAND : INK,
                }}
              >
                {board.bq.toFixed(1)}
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  paddingBottom: 8,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: 30,
                    fontWeight: 600,
                    color: INK,
                  }}
                >
                  {board.rank
                    ? `BQ · #${board.rank} of ${of}`
                    : "BQ · Graduate"}
                </div>
                <div style={{ display: "flex", fontSize: 24, color: MUTED }}>
                  {isGh ? "on GitHub at TIU" : "on LeetCode at TIU"}
                </div>
              </div>
            </div>
          )}
          {board && (
            <div
              style={{
                display: "flex",
                marginTop: 32,
                height: 14,
                borderRadius: 999,
                background: "#f4f4f5",
                overflow: "hidden",
                gap: 3,
              }}
            >
              {board.parts
                .filter((x) => x.points > 0)
                .map((x, i) => (
                  <div
                    key={x.key}
                    style={{
                      display: "flex",
                      width: `${x.points}%`,
                      height: "100%",
                      background: SHADES[i % SHADES.length],
                    }}
                  />
                ))}
            </div>
          )}
          {board && (
            <div
              style={{
                display: "flex",
                fontSize: 24,
                color: MUTED,
                marginTop: 16,
              }}
            >
              {board.why}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 22,
          fontSize: 24,
          color: MUTED,
          paddingLeft: 8,
          paddingRight: 8,
        }}
      >
        <div style={{ display: "flex", fontWeight: 600, color: INK }}>
          Builders of TIU
        </div>
        <div style={{ display: "flex" }}>Who&apos;s building at TIU</div>
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}

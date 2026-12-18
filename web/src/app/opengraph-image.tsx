import { ImageResponse } from "next/og";
import {
  avatarPng,
  BRAND,
  fallbackBg,
  INK,
  LINE,
  MUTED,
  ogFonts,
} from "@/features/og/card";
import { rows, snapshot } from "@/lib/data";

export const alt = "Builders of TIU: who's building at TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  const s = snapshot();
  const top = rows("github").slice(0, 3);
  const pics = await Promise.all(top.map((r) => avatarPng(r.id, r.avatar)));
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#fafafa",
        padding: 72,
        fontFamily: "Geist",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 88,
            fontWeight: 600,
            letterSpacing: -4,
            color: INK,
            lineHeight: 1,
          }}
        >
          Who&apos;s building at TIU
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 32,
            color: MUTED,
            marginTop: 24,
            maxWidth: 900,
          }}
        >
          {`Techno India University students, ranked: ${s.board.counts.rankedGithub} on GitHub, ${s.board.counts.rankedLeetcode} on LeetCode. Every score shows what it's made of.`}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", gap: 20 }}>
          {top.map((r, i) =>
            pics[i] ? (
              // biome-ignore lint/performance/noImgElement: Satori renders <img>
              <img
                key={r.id}
                src={pics[i]!}
                width={112}
                height={112}
                alt=""
                style={{
                  borderRadius: 999,
                  border: i === 0 ? `6px solid ${BRAND}` : `2px solid ${LINE}`,
                }}
              />
            ) : (
              <div
                key={r.id}
                style={{
                  display: "flex",
                  width: 112,
                  height: 112,
                  borderRadius: 999,
                  backgroundImage: fallbackBg(r.id),
                }}
              />
            ),
          )}
        </div>
        <div
          style={{ display: "flex", fontSize: 36, fontWeight: 600, color: INK }}
        >
          Builders of TIU
        </div>
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}

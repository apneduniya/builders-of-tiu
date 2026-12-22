import { ImageResponse } from "next/og";
import {
  avatarPng,
  fallbackBg,
  hillsPng,
  INK,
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
  const [pics, bg] = await Promise.all([
    Promise.all(top.map((r) => avatarPng(r.id, r.avatar))),
    hillsPng(),
  ]);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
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
          alignItems: "center",
          width: 900,
          padding: "52px 56px",
          borderRadius: 40,
          background: "#ffffff",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage Grotesque",
            fontSize: 92,
            fontWeight: 600,
            letterSpacing: -2.2,
            lineHeight: 1,
          }}
        >
          who&apos;s building at tiu
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 28,
            color: MUTED,
            marginTop: 20,
            textAlign: "center",
          }}
        >
          {`${s.board.counts.rankedGithub} techno india university students ranked on github, ${s.board.counts.rankedLeetcode} on leetcode. every score shows what it's made of.`}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginTop: 34,
          }}
        >
          {top.map((r, i) =>
            pics[i] ? (
              // biome-ignore lint/performance/noImgElement: Satori renders <img>
              <img
                key={r.id}
                src={pics[i]!}
                width={72}
                height={72}
                alt=""
                style={{ borderRadius: 18 }}
              />
            ) : (
              <div
                key={r.id}
                style={{
                  display: "flex",
                  width: 72,
                  height: 72,
                  borderRadius: 18,
                  backgroundImage: fallbackBg(r.id),
                }}
              />
            ),
          )}
          <div
            style={{
              display: "flex",
              fontFamily: "Bricolage Grotesque",
              fontSize: 30,
              fontWeight: 600,
              marginLeft: 12,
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

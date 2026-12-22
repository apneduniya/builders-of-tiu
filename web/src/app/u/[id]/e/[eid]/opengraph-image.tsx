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
import { type FeedItem, feedEvent, shareableItems } from "@/lib/feed";
import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";

export const alt = "What a TIU student did, on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  const items = shareableItems();
  return items.length
    ? items.map((e) => ({ id: e.person, eid: e.id }))
    : [{ id: "_", eid: "_" }];
}

/** The sentence in three pieces, so the subject can be set heavier: ["Shipped", "snip", ""]. */
function parts(e: FeedItem): [string, string, string] {
  const repo = e.repo?.split("/")[1] ?? "";
  const n = (e.value ?? 0).toLocaleString("en-IN");
  switch (e.kind) {
    case "pr":
      return [
        e.count > 1 ? `Got ${e.count} PRs merged into` : "Got a PR merged into",
        e.repo ?? "",
        "",
      ];
    case "shipped":
      return ["Shipped", repo, ""];
    case "started":
      return ["Started", repo, ""];
    case "level":
      return [
        "Reached",
        LEVEL_NAME[e.level as Level] ?? e.level ?? "",
        `on ${e.board === "leetcode" ? "LeetCode" : "GitHub"}`,
      ];
    case "leetcode":
      return e.metric === "hard"
        ? ["Solved a first", "hard", "problem on LeetCode"]
        : e.metric === "rating"
          ? ["Reached a", n, "contest rating on LeetCode"]
          : ["Passed", n, "problems on LeetCode"];
    case "stars":
      return ["Reached", n, `stars on ${repo}`];
    default:
      return ["Claimed their profile on", "Builders of TIU", ""];
  }
}

/** "21 Dec 2026" */
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

// The WhatsApp preview for one event, the same white card on the pixel hills as the profile's: who, then what they
// did in big type (the subject heavier), then where it lives and when.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string; eid: string }>;
}) {
  const { id, eid } = await params;
  const e = feedEvent(id, eid);
  const [img, bg] = await Promise.all([
    e ? avatarPng(e.person, e.avatar) : null,
    hillsPng(),
  ]);
  const [before, subject, after] = e ? parts(e) : ["Builds in public", "", ""];
  // the PR's title, or the project's own description, under the sentence
  const detail = e?.text ?? null;
  const where = !e
    ? ""
    : e.live
      ? new URL(e.live).host.replace(/^www\./, "")
      : e.kind === "pr" && e.text
        ? e.text
        : (e.repo ?? (e.kind === "leetcode" ? "LeetCode" : ""));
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
          width: 860,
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
              width={64}
              height={64}
              style={{ borderRadius: 16 }}
              alt=""
            />
          ) : (
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 16,
                display: "flex",
                backgroundImage: fallbackBg(e?.person ?? "tiu"),
              }}
            />
          )}
          <div
            style={{
              display: "flex",
              fontSize: 32,
              fontWeight: 500,
              letterSpacing: -1,
            }}
          >
            {e?.name ?? "Builders of TIU"}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            columnGap: 16,
            marginTop: 44,
            fontFamily: "Bricolage Grotesque",
            fontSize: 58,
            fontWeight: 500,
            lineHeight: 1.1,
            letterSpacing: -1.4,
            color: "#45464d",
          }}
        >
          {[before, subject, after].filter(Boolean).map((t, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: three fixed slots
              key={i}
              style={{
                fontWeight: t === subject ? 600 : 500,
                color: t === subject ? INK : "#45464d",
              }}
            >
              {t}
            </span>
          ))}
        </div>
        {detail && (
          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontSize: 26,
              lineHeight: 1.35,
              color: MUTED,
              maxHeight: 72,
              overflow: "hidden",
            }}
          >
            {detail}
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 24,
            marginTop: "auto",
            paddingTop: 20,
            borderTop: `2px solid ${LINE}`,
            fontSize: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              color: MUTED,
              overflow: "hidden",
              whiteSpace: "nowrap",
              maxWidth: 560,
            }}
          >
            {[where === detail ? "" : where, e ? day(e.date) : ""]
              .filter(Boolean)
              .join(" · ")}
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

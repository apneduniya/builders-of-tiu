import {
  OnPlinth,
  PAD,
  photoUrl,
  riverPng,
  Scene,
  shareImage,
  Wordmark,
} from "@/features/og/card";
import { type FeedItem, feedEvent } from "@/lib/feed";
import { displayName } from "@/lib/format";
import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";

export const alt = "What someone built, on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
// drawn when someone first asks for it, then kept until its data changes (ADR 0015)
export const generateStaticParams = () => [];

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

// The WhatsApp preview for one event, on the same river and plinth as the profile's: what they did in big type (the
// subject heavier), then who, when and where it lives.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string; eid: string }>;
}) {
  const { id, eid } = await params;
  const e = await feedEvent(id, eid);
  const [photo, bg] = await Promise.all([
    photoUrl(e?.person ?? "tiu", e?.avatar ?? false),
    riverPng("stand"),
  ]);
  const said = (e ? parts(e) : ["Builds in public", "", ""]).filter(Boolean);
  const subject = e ? parts(e)[1] : "";
  const long = said.join(" ").length;
  // the PR's title, or the project's own description, under the sentence
  // the card's fonts have no Bengali or Hindi letters
  const detail =
    e?.text && /^[\p{Script=Latin}\p{P}\p{S}\p{N}\s]*$/u.test(e.text)
      ? e.text
      : null;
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
            display: "flex",
            flexWrap: "wrap",
            columnGap: 18,
            marginTop: 32,
            fontFamily: "Bricolage Grotesque",
            fontSize: long > 44 ? 58 : long > 26 ? 70 : 88,
            fontWeight: 500,
            lineHeight: 1.06,
            letterSpacing: -2,
            wordBreak: "break-word",
          }}
        >
          {said.map((t, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: three fixed slots
              key={i}
              style={{ fontWeight: t === subject ? 600 : 500 }}
            >
              {t}
            </span>
          ))}
        </div>
        {detail && (
          <div
            style={{
              display: "block",
              lineClamp: 1,
              maxWidth: 680, // short of the bridge
              marginTop: 16,
              fontSize: 28,
              lineHeight: 1.35,
              letterSpacing: -0.3,
            }}
          >
            {detail}
          </div>
        )}
        <div
          style={{
            display: "flex",
            marginTop: 22,
            fontSize: 30,
            letterSpacing: -0.3,
          }}
        >
          <span style={{ fontWeight: 600 }}>
            {e ? displayName(e.name) : "Builders of TIU"}
          </span>
          {e && <span>{`, ${day(e.date)}`}</span>}
        </div>
      </div>
      <OnPlinth photo={photo} level={e?.personLevel ?? undefined} />
    </Scene>,
  );
}

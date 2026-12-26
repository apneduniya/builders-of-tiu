import { People, riverPng, Scene, shareImage, Words } from "@/features/og/card";
import { rows, snapshot } from "@/lib/data";

export const alt =
  "TIU on LeetCode. Techno India University students, ranked on problems, contests and rating";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// The LeetCode board's opening: its title and its own top three.
export default async function Image() {
  const n = (await snapshot()).board.counts.rankedLeetcode;
  return shareImage(
    <Scene bg={await riverPng("podium")}>
      <Words
        title="TIU on LeetCode."
        titleSize={112}
        lines={[`${n} students, ranked on`, "problems, contests and rating."]}
      />
      {await People({ who: await rows("leetcode"), on: "podium" })}
    </Scene>,
  );
}

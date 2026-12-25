import { People, riverPng, Scene, shareImage, Words } from "@/features/og/card";
import { rows, snapshot } from "@/lib/data";

export const alt =
  "Where TIU ships. Techno India University students, ranked on real work, on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// The board's own opening as a picture: the hero's title on the river, today's top three on their plinths.
export default async function Image() {
  const n = (await snapshot()).board.counts.rankedGithub;
  return shareImage(
    <Scene bg={await riverPng("podium")}>
      <Words
        title="Where TIU ships."
        titleSize={116}
        lines={[
          `${n} Techno India University`,
          "students, ranked on real work.",
        ]}
      />
      {await People({ who: await rows("github"), on: "podium" })}
    </Scene>,
  );
}

import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Get on the board: ask to be added to Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// A plinth nobody stands on yet, so the cat has it.
export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Get on the board"
        lines={["Tell us where you study,", "and we'll check and add you."]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

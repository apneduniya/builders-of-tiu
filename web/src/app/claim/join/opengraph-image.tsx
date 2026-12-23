import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Get on the board: connect GitHub to join Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// A plinth nobody stands on yet, so the cat has it.
export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Get on the board"
        lines={["Connect GitHub and", "claim your place."]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

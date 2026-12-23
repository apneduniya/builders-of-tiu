import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Is Techno India University good for coding?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Good for coding?"
        titleSize={104}
        lines={[
          "Techno India University, answered with",
          "its students’ public work.",
        ]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

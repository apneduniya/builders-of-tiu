import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Projects by Techno India University students";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Built at TIU"
        titleSize={104}
        lines={["Live projects by students,", "and the code behind them."]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

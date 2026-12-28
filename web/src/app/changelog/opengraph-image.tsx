import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Changelog: what changed on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words title="Changelog" lines={["What changed on Builders of TIU."]} />
      <CatOnPlinth />
    </Scene>,
  );
}

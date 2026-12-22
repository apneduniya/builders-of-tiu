import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Claim your profile on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// Where a claim lands. Personal, so the image is the same for everyone.
export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Claim your profile"
        lines={[
          "Sign in with GitHub, then set your year",
          "and link your LeetCode.",
        ]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

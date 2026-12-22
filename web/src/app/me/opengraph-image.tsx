import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Your profile on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// Settings are private, so the image is the same for everyone.
export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Your profile"
        lines={["Set your year, department", "and links."]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

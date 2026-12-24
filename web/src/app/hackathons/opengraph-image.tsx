import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "Upcoming hackathons in Kolkata";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title="Hackathons in Kolkata"
        titleSize={92}
        lines={["Dates, venues and deadlines,", "checked every day."]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

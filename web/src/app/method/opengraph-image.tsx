import {
  LevelStairs,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";

export const alt = "How ranking works: five levels, and every rule in public";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// The five levels as steps up from the river.
export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stairs")}>
      <Words
        title="How ranking works"
        lines={["Five levels, one score out of 10,", "every rule in public."]}
      />
      <LevelStairs />
    </Scene>,
  );
}

import {
  LevelStairs,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";
import { people } from "@/lib/data";

export const alt = "Techno India University students, A to Z";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(
    <Scene bg={await riverPng("stairs")}>
      <Words
        title="TIU students, A to Z"
        lines={[
          `${(await people()).length} students and the work`,
          "they have made public.",
        ]}
      />
      <LevelStairs />
    </Scene>,
  );
}

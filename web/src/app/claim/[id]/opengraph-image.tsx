import {
  framedPhoto,
  OnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";
import { people, person } from "@/lib/data";
import { displayName } from "@/lib/format";

export const alt = "Claim your profile on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

// What a friend sends you when they find you on the board: your own plinth, and a question. No score or rank, so it is
// kind at every level and stays the same from day to day.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const p = person((await params).id);
  if (!p) return new Response("not found", { status: 404 });
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title={p.claimed ? "Already claimed" : "Is this you?"}
        titleSize={116}
        name={displayName(p.name)}
        lines={[
          p.claimed
            ? "If it's yours, sign in to manage it."
            : "Claim your profile and make it yours.",
        ]}
      />
      <OnPlinth
        photo={await framedPhoto(p.id, p.avatar, 184)}
        level={(p.gh ?? p.lc)?.level}
      />
    </Scene>,
  );
}

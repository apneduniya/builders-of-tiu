import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";
import { hackathon } from "@/lib/data";
import { days, place, year } from "@/lib/hackathon-text";

export const alt = "When and where the hackathon is";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const generateStaticParams = () => [];

const short = (s: string, n: number) =>
  s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const e = (await hackathon((await params).slug)).shown?.e;
  if (!e) return new Response("not found", { status: 404 });
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title={short(e.name, 34)}
        titleSize={e.name.length > 18 ? 72 : 92}
        lines={[
          e.starts ? `${days(e)} ${year(e.starts)}` : "Dates to come",
          short(place(e), 44),
        ]}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

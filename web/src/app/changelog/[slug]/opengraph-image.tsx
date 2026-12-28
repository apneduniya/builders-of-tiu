import {
  CatOnPlinth,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";
import { ENTRIES } from "@/lib/changelog";

export const alt = "What changed on Builders of TIU";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const generateStaticParams = () => ENTRIES.map(({ slug }) => ({ slug }));

/** The first sentence, in lines that end before the cat. */
function lines(summary: string) {
  const out = [""];
  for (const word of summary.split(/(?<=[.!?]) /)[0]!.split(" ")) {
    const line = `${out.at(-1)} ${word}`.trim();
    if (line.length > 42) out.push(word);
    else out[out.length - 1] = line;
  }
  return out.slice(0, 3);
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const e = ENTRIES.find((e) => e.slug === slug);
  if (!e) return new Response("not found", { status: 404 });
  return shareImage(
    <Scene bg={await riverPng("stand")}>
      <Words
        title={e.title}
        titleSize={e.title.length > 18 ? 64 : 92}
        lines={lines(e.summary)}
      />
      <CatOnPlinth />
    </Scene>,
  );
}

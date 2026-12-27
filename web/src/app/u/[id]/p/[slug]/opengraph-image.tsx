import {
  OnPlinth,
  photoUrl,
  riverPng,
  Scene,
  shareImage,
  Words,
} from "@/features/og/card";
import { profile } from "@/lib/data";
import { displayName } from "@/lib/format";

export const alt = "The project and who made it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";
export const generateStaticParams = () => [];

export default async function Image({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  const { id, slug } = await params;
  const it = await profile(id);
  const x = it && Object.hasOwn(it.pages, slug) ? it.pages[slug] : null;
  if (!it || !x) return new Response("not found", { status: 404 });
  const [photo, bg] = await Promise.all([
    photoUrl(it.p.id, it.p.avatar),
    riverPng("stand"),
  ]);
  return shareImage(
    <Scene bg={bg}>
      <Words
        title={x.title}
        titleSize={x.title.length > 24 ? 52 : x.title.length > 16 ? 68 : 92}
        lines={[
          `Built by ${displayName(it.p.name)}`,
          "at Techno India University",
        ]}
      />
      <OnPlinth photo={photo} />
    </Scene>,
  );
}

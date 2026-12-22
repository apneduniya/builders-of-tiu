import { WALLS } from "@/components/site/wall";
import { wallFile, wallPng } from "@/components/site/wall-art";
import { people } from "@/lib/data";

// The footer's wall as files of its own, so no page carries the drawing and browsers fetch only the size they show.
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return WALLS.map((size) => ({ file: wallFile(size, people().length).file }));
}

export async function GET(
  _: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const n = people().length;
  const size = WALLS.find((s) => wallFile(s, n).file === file);
  if (!size) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await wallPng(size, n)), {
    headers: { "content-type": "image/png" },
  });
}

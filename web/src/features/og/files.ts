import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { bindings } from "@/lib/cloudflare";

// What share images are made of: from the data bucket on Cloudflare (put there by scripts/release.ts), from the working
// copy everywhere else.
async function get(key: string, file: string): Promise<ArrayBuffer | null> {
  const env = bindings();
  if (env) return (await env.DATA.get(key))?.arrayBuffer() ?? null;
  const b = await readFile(/* turbopackIgnore: true */ file).catch(() => null);
  return b && (new Uint8Array(b).buffer as ArrayBuffer);
}

/** A font or a scene. */
export async function ogFile(path: string): Promise<ArrayBuffer> {
  const b = await get(
    `og/${path}`,
    join(/* turbopackIgnore: true */ process.cwd(), "src/features/og", path),
  );
  if (!b) throw new Error(`share images: ${path} is missing`);
  return b;
}

/** Someone's photo as a JPEG (the site's own are WebP, which Satori can't read); null when it isn't there. */
export const ogPhoto = (id: string) =>
  get(
    `og/people/${id}.jpg`,
    join(
      /* turbopackIgnore: true */ process.cwd(),
      "..",
      "data",
      "public",
      "og",
      `${id}.jpg`,
    ),
  );

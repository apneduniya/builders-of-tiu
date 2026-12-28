// The bucket the releases are in, with a time limit on every question. Bun's S3Client can't be told to stop, and when R2 takes
// a request and never answers it waits six minutes. fetch signs and sends the same request, and a signal ends it for good:
// the connection is closed, so nothing more is sent and nothing keeps the process alive. R2 may still store an upload it had
// all of, which is why a try only ever repeats the same bytes.
import type { S3Options } from "bun";

/** For a question with a short answer. */
export const SHORT = 5_000;
/** For an upload: 20 s to be answered, and the time `bytes` take at 50 KB a second. Slower than that counts as no answer. */
export const patience = (bytes: number) => 20_000 + bytes / 50;

export type Bucket = S3Options & { bucket: string };

/**
 * Asks once. The time limit is for the whole answer, not just its start. Names are plain letters, digits and ._-/ here:
 * fetch would write a space or an accent differently from S3Client.
 */
async function ask(
  { bucket, ...s3 }: Bucket,
  method: string,
  key: string,
  ms: number,
  body?: string | Buffer,
  type?: string,
): Promise<{ text: string; code?: string }> {
  const r = await fetch(`s3://${bucket}/${key}`, {
    method,
    body: body as BodyInit | undefined,
    // the type S3Client gives a file
    ...(body !== undefined && {
      headers: { "Content-Type": Bun.file(key, type ? { type } : {}).type },
    }),
    s3,
    signal: AbortSignal.timeout(ms),
  });
  const text = await r.text();
  if (r.ok) return { text };
  const code = text.match(/<Code>(\w+)<\/Code>/)?.[1] ?? "";
  if (code === "NoSuchKey") return { text, code };
  throw new Error(`R2 said ${r.status} ${code}`);
}

/** What is in the bucket under this name. null only when R2 says there is nothing: no answer is an error. */
export async function get(b: Bucket, key: string, ms = SHORT) {
  const { text, code } = await ask(b, "GET", key, ms);
  return code ? null : text;
}

export async function put(
  b: Bucket,
  key: string,
  body: string | Buffer,
  type?: string,
  ms: number = patience(Buffer.byteLength(body)),
) {
  const { code } = await ask(b, "PUT", key, ms, body, type);
  if (code) throw new Error(`R2 said ${code}`);
}

export async function remove(b: Bucket, key: string, ms = patience(0)) {
  await ask(b, "DELETE", key, ms);
}

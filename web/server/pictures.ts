// The pipeline's pictures (photos, project covers, site icons) and the ones people add to their projects (uploads), kept in
// the data bucket so a new one needs no deploy.
import type { Env } from "./core";
import { stepOf } from "./edge-cache";

const PATH =
  /^\/(avatars|projects|favicons|uploads)\/[\w.-]+\.(webp|png|svg|ico|jpg)$/;
// a browser keeps a photo for a day; we keep it ten minutes, so the photo of someone who left is gone soon after they are
const KEEP =
  "public, max-age=86400, s-maxage=600, stale-while-revalidate=604800";

/** The picture at this address, or null when the address isn't one. */
export async function picture(
  req: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  const { pathname } = new URL(req.url);
  if (!PATH.test(pathname) || (req.method !== "GET" && req.method !== "HEAD"))
    return null;
  // where Cloudflare's cache is in front of us it keeps the photo (edge-cache.ts), and twice ten minutes would be twenty
  const cache = stepOf(env) > 1 ? null : caches.default;
  const hit = await cache?.match(req.url);
  if (hit) return hit;
  const file = pathname.slice(1);
  const o =
    (await env.DATA.get(file)) ??
    // the podium's size is made with the next release after someone's photo; until then the one it was made from
    (file.endsWith("-160.webp")
      ? await env.DATA.get(file.replace("-160.", "-256."))
      : null);
  if (!o) return new Response("not found", { status: 404 });
  const h = new Headers({
    "Cache-Control": KEEP,
    ETag: o.httpEtag,
    "X-Content-Type-Options": "nosniff",
    // an SVG opened on its own can't run anything
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
  });
  o.writeHttpMetadata(h);
  const res = new Response(o.body, { headers: h });
  if (cache) ctx.waitUntil(cache.put(req.url, res.clone()));
  return res;
}

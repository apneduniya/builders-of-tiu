// Passes PostHog's events on from our own address, so the browser never contacts another site (CSP connect-src 'self').
// Only the event endpoints: this is not an open proxy.
import { type Ctx, error, sameOrigin } from "../../../server/core";
import { forwardHeaders, isEventPath } from "../../../server/posthog";

export const onRequestPost = async (ctx: Ctx) => {
  const { env, request } = ctx;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/p/, "");
  if (!isEventPath(path)) return error("not-found", 404, "Nothing here.");
  if (!sameOrigin(request)) return error("origin", 403, "Not from this site.");
  const data = await request.arrayBuffer();
  if (data.byteLength > 1_000_000)
    return error("too-big", 413, "Too much at once.");
  const res = await fetch(
    `${env.POSTHOG_HOST ?? "https://us.i.posthog.com"}${path}${url.search}`,
    { method: "POST", headers: forwardHeaders(request.headers), body: data },
  );
  return new Response(res.body, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
};

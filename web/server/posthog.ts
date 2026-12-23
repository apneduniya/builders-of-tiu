/** The endpoints posthog-js sends events to. */
export const isEventPath = (path: string) =>
  /^\/(e|i\/v0\/e|batch)\/?$/.test(path);

/**
 * What PostHog needs and nothing else: never our cookies (they hold the session). The address and browser go along
 * because PostHog's cookieless mode counts visitors with a hash of them that changes daily.
 */
export function forwardHeaders(from: Headers): Headers {
  const h = new Headers();
  for (const k of ["content-type", "user-agent", "origin", "accept-language"]) {
    const v = from.get(k);
    if (v) h.set(k, v);
  }
  const ip = from.get("cf-connecting-ip");
  if (ip) h.set("X-Forwarded-For", ip);
  return h;
}

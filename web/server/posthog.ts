/** The endpoints posthog-js sends events (and, on /s, recordings) to. */
export const isEventPath = (path: string) =>
  /^\/(e|i\/v0\/e|batch|s)\/?$/.test(path);
/** The project's public settings, which the recorder waits for before it starts. The only thing that may be read. */
export const isConfigPath = (path: string) =>
  /^\/array\/phc_[A-Za-z0-9]+\/config\/?$/.test(path);
/** A recording's first picture of a page is far bigger than an event. */
export const maxBytes = (path: string) =>
  path.startsWith("/s") ? 8_000_000 : 1_000_000;

/**
 * What PostHog needs and nothing else: never our cookies (they hold the session). The address and browser go along
 * because PostHog reads the device from one and the country from the other, and then drops the address.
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

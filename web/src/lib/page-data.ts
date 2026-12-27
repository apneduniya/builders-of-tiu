// An open tab downloads a release once, and whole (components/site/freshness.tsx).
//
// Next draws a page while its answer is still coming in, so a line cut halfway takes the page away. A refresh that fails, it
// answers by loading everything again. So the tab asks for the page's data itself, and Next gets it only once all of it is here.

/** An answer can take seconds: the first to ask after a release waits for the page to be drawn. Longer than this is never. */
const PATIENCE = 30_000;

/** What this page shows now, as Next would ask for it. Fails when it doesn't arrive whole. */
export async function askPage(): Promise<Response> {
  // the empty _rsc goes with asking for the whole page: without it Next sends the request on a detour
  const r = await fetch(`${location.pathname}?_rsc`, {
    headers: { RSC: "1" },
    signal: AbortSignal.timeout(PATIENCE),
  });
  if (!r.ok || !r.headers.get("content-type")?.startsWith("text/x-component"))
    throw new Error(`page: ${r.status}`);
  await r.clone().arrayBuffer();
  return r;
}

/** Gives Next this answer the next time it asks for this page, in place of a second download. */
export function handOver(page: Response) {
  const path = location.pathname;
  const network = window.fetch;
  let given = false;
  const once = (input: RequestInfo | URL, init?: RequestInit) => {
    const asked = new Headers(init?.headers);
    if (
      given ||
      !asked.has("RSC") ||
      asked.has("Next-Router-Prefetch") || // a link being made ready
      new URL(input instanceof Request ? input.url : input, location.href)
        .pathname !== path
    )
      return network(input, init);
    given = true;
    // unless something else has put itself in between
    if (window.fetch === once) window.fetch = network;
    return Promise.resolve(page);
  };
  window.fetch = once as typeof fetch;
}

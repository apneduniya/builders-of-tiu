// An open tab downloads a release once, and whole (components/site/freshness.tsx).
//
// Next draws a page while its answer is still coming in, so a line cut halfway takes the page away. A refresh that fails, it
// answers by loading everything again. So the tab asks for the page's data itself, and Next gets it only once all of it is here.

/** An answer can take seconds: the first to ask after a release waits for the page to be drawn. Longer than this is never. */
const PATIENCE = 30_000;
/** Next asks within milliseconds of a refresh, 55 on a very slow phone. When it hasn't by now, it was doing something else. */
const SOON = 1_000;

/** A page's data, all of it, and which page it is. */
export type PageData = { path: string; answer: Response };

/** What this page shows now, as Next would ask for it. Fails when it doesn't arrive whole. */
export async function askPage(): Promise<PageData> {
  const path = location.pathname;
  // the empty _rsc goes with asking for the whole page: without it Next sends the request on a detour
  const answer = await fetch(`${path}?_rsc`, {
    headers: { RSC: "1" },
    signal: AbortSignal.timeout(PATIENCE),
  });
  if (
    !answer.ok ||
    !answer.headers.get("content-type")?.startsWith("text/x-component")
  )
    throw new Error(`page: ${answer.status}`);
  await answer.clone().arrayBuffer();
  return { path, answer };
}

/** Next refreshing the page at `path`, and nothing else. Its tree says "refetch" at the top only when all of the page is asked
 *  for again; a link says so further down. Anything this doesn't know goes to the network. */
function isRefresh(path: string, input: RequestInfo | URL, init?: RequestInit) {
  try {
    const asked = new Headers(init?.headers);
    if ([...asked.keys()].join() !== "next-router-state-tree,rsc") return false;
    const tree = decodeURIComponent(asked.get("next-router-state-tree") ?? "");
    const url = new URL(String(input), location.href);
    return (
      url.origin === location.origin &&
      url.pathname === path &&
      location.pathname === path &&
      JSON.parse(tree)[3] === "refetch"
    );
  } catch {
    return false;
  }
}

let putBack = () => {};

/** Gives Next this page when it asks for it, in place of a second download: once, within a second, and only on the page it is
 *  of. After that `fetch` is as it was. */
export function handOver({ path, answer }: PageData) {
  putBack(); // never two
  const network = window.fetch;
  let over = false;
  const standIn = (input: RequestInfo | URL, init?: RequestInit) => {
    if (over || !isRefresh(path, input, init)) return network(input, init);
    end();
    return Promise.resolve(answer);
  };
  const end = () => {
    over = true;
    clearTimeout(timer);
    // unless something else has put itself in between; then this only passes on
    if (window.fetch === standIn) window.fetch = network;
  };
  const timer = setTimeout(end, SOON);
  window.fetch = standIn as typeof fetch;
  putBack = end;
}

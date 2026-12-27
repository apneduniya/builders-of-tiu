// What a browser may do with the copy of a page it already has. Next writes its rule for a CDN in front of the site
// ("s-maxage=…, stale-while-revalidate=…"), but there is none, and browsers follow the second half too: for a month they
// may show their old copy first and ask us afterwards. An open tab that asked for new numbers got old ones, and a copy
// from before a deploy made Next load the whole page again (docs/adr/0015-drawn-when-data-changes.md).

/** Kept, for Back and for a short "nothing changed", but never shown without asking us first. */
const ASK = "public, max-age=0, must-revalidate";

/** Everything Next draws goes through here, on the Worker and in the browser tests. An answer with a rule for browsers of its
 *  own (max-age, no-store) keeps it. */
export function askFirst(res: Response): Response {
  const rule = res.headers.get("cache-control") ?? "";
  if (!rule.includes("s-maxage") || rule.includes("max-age=")) return res;
  const asked = new Response(res.body, res);
  asked.headers.set("cache-control", ASK);
  return asked;
}

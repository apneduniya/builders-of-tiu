// What a browser may do with the copy of a page it already has. Next writes its rule for a CDN in front of the site
// ("s-maxage=…, stale-while-revalidate=…"), but there is none, and browsers follow the second half too: for a month they
// may show their old copy first and ask us afterwards. An open tab that asked for new numbers got old ones, and a copy
// from before a deploy made Next load the whole page again (docs/adr/0015-drawn-when-data-changes.md).

/** Kept, for Back and for a short "nothing changed", but never shown without asking us first. */
const ASK = "public, max-age=0, must-revalidate";

/** What may be shown for a while without asking. public/_headers can't say this: it is only read for files, and Next draws
 *  these. */
const KEEP: [RegExp, string][] = [
  // GitHub keeps a copy of README pictures for as long as this says
  [/^\/u\/[^/]+(\/p\/[^/]+)?\/badge\.png$/, "public, max-age=3600"],
  [/^\/activity\.xml$/, "public, max-age=3600"],
];

/** Everything Next draws goes through here, on the Worker and in the browser tests. An answer with a rule for browsers of its
 *  own (max-age, no-store) keeps it. */
export function askFirst(res: Response, path: string): Response {
  const rule = res.headers.get("cache-control") ?? "";
  // only the thing itself: a "not found" is never kept
  const found = res.status === 200 || res.status === 304;
  const keep = found && KEEP.find(([at]) => at.test(path))?.[1];
  if (!keep && (!rule.includes("s-maxage") || rule.includes("max-age=")))
    return res;
  const asked = new Response(res.body, res);
  asked.headers.set("cache-control", keep || ASK);
  return asked;
}

/**
 * What Next answers, or a short "nothing changed" (304) when the browser already has it. `ask` asks Next. Whatever goes wrong
 * in here, an answer that breaks off included, Next is asked again and the visitor gets what it says, as if none of this were
 * there.
 */
export async function ifChanged(
  req: Request,
  ask: (req: Request) => Promise<Response>,
  code: string,
): Promise<Response> {
  if (req.method !== "GET") return ask(req);
  try {
    // Next would compare with names of its own
    const headers = new Headers(req.headers);
    headers.delete("if-none-match");
    const drawn = await ask(new Request(req, { headers }));
    return unchanged(req, await named(drawn, code));
  } catch (e) {
    console.error("sent without comparing", req.url, e);
    return ask(req);
  }
}

/**
 * Names an answer by its contents (ETag), so a browser can ask whether its copy is still right. Next's own names won't do: a
 * page has one name when it is drawn and another when it is kept, and a drawn picture or JSON has none. A page's name also
 * holds the code's, because the Worker still writes the styles and the start script into it (first-paint.ts).
 */
async function named(res: Response, code: string): Promise<Response> {
  if (res.status !== 200 || !res.body) return res;
  if (/no-store|private/.test(res.headers.get("cache-control") ?? ""))
    return res;
  const body = await res.arrayBuffer();
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const name = [...sum.subarray(0, 16)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const page = res.headers.get("content-type")?.startsWith("text/html");
  const out = new Response(body, res);
  out.headers.set("etag", page ? `"${name}-page${code}"` : `"${name}"`);
  return out;
}

/** W/"a" and "a" are the same copy: Cloudflare marks a name W/ when it compresses the answer. */
const bare = (tag: string) => tag.trim().replace(/^W\//, "");

/** The answer, or a 304 when the browser has the one with this name. */
export function unchanged(req: Request, res: Response): Response {
  const has = req.headers.get("if-none-match")?.split(",").map(bare);
  const tag = res.headers.get("etag");
  if (!has || !tag || req.method !== "GET" || res.status !== 200) return res;
  if (!has.some((t) => t === "*" || t === bare(tag))) return res;
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  const short = new Response(null, { status: 304, headers });
  // last, so the answer is still whole if anything above fails
  res.body?.cancel().catch(() => {});
  return short;
}

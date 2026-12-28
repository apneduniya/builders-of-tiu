// A stand-in for Workers Cache, which `wrangler dev` doesn't have, by the rules Cloudflare writes down
// (https://developers.cloudflare.com/workers/cache/, read on 28 Dec 2026), on a clock the test moves. It is not Cloudflare:
// how fast a hit or a purge really is, only the preview can say.
import { setSystemTime } from "bun:test";

// signatures are worked out beside JavaScript: the clock waits for those that are under way
let signing = 0;
const real = {} as Record<string, (...a: never[]) => Promise<unknown>>;
const SIGNS = ["digest", "sign", "verify", "importKey"] as const;
export function countSigning() {
  for (const k of SIGNS) {
    real[k] = crypto.subtle[k] as never;
    Object.assign(crypto.subtle, {
      [k]: (...a: never[]) => {
        signing++;
        return real[k]!.apply(crypto.subtle, a).finally(() => signing--);
      },
    });
  }
}
export function stopCounting() {
  for (const k of SIGNS) Object.assign(crypto.subtle, { [k]: real[k] });
}

/** Time that passes only when everything else has happened. */
export class Clock {
  now = Date.parse("2026-12-28T06:00:00Z");
  private todo: { at: number; n: number; go: () => void }[] = [];
  private n = 0;
  constructor() {
    setSystemTime(this.now);
  }
  at(at: number, go: () => void) {
    this.todo.push({ at: Math.max(at, this.now), n: this.n++, go });
  }
  sleep = (ms: number) => new Promise<void>((go) => this.at(this.now + ms, go));
  /** Runs what is due until then, each step once everything before it has settled. */
  async until(end: number) {
    for (;;) {
      for (let i = 0; i < 4 || signing; i++)
        await new Promise((r) => setImmediate(r));
      this.todo.sort((a, b) => a.at - b.at || a.n - b.n);
      const next = this.todo[0];
      if (!next || next.at > end) break;
      this.todo.shift();
      this.now = next.at;
      setSystemTime(this.now);
      next.go();
    }
    this.now = end;
    setSystemTime(end);
  }
}

type Copy = {
  vary: [string, string | null][];
  tags: string[];
  until: number;
  status: number;
  headers: [string, string][];
  body: string;
};
export type Answer = {
  from: "near" | "far" | "worker";
  status: number;
  headers: Headers;
  body: string;
};
type Run = (req: Request) => Promise<Response>;

/** What is kept when an answer says nothing about it. */
const SAID_NOTHING: Record<number, number> = {
  200: 7200,
  203: 7200,
  204: 7200,
  300: 1200,
  301: 1200,
  404: 180,
  405: 60,
  410: 180,
  414: 60,
  501: 60,
};

/** Seconds it may be kept; 0 is not at all. */
export function keptFor(req: Request, res: Response): number {
  const h = res.headers;
  if (h.has("set-cookie") || h.get("vary") === "*") return 0;
  if (res.status === 206 || res.status === 304) return 0;
  if (res.status >= 520 && res.status <= 526) return 0;
  // the most specific one alone counts
  const rule =
    h.get("cloudflare-cdn-cache-control") ??
    h.get("cdn-cache-control") ??
    h.get("cache-control");
  if (
    req.headers.has("authorization") &&
    !/public|must-revalidate|s-maxage/.test(rule ?? "")
  )
    return 0;
  if (rule === null) return SAID_NOTHING[res.status] ?? 0;
  if (/no-store|private|no-cache/.test(rule)) return 0;
  const age = rule.match(/s-maxage=(\d+)/) ?? rule.match(/max-age=(\d+)/);
  return age ? Number(age[1]) : 0;
}

export class Edge {
  /** place -> name -> copies; "" is the far tier */
  private kept = new Map<string, Map<string, Copy[]>>();
  private coming = new Map<string, Promise<Copy | null>>();
  /** tries left for the whole account: 25 at once, 5 more a minute */
  private tries = 25;
  private counted: number;
  refuse = false;
  purges = { taken: 0, refused: 0 };

  constructor(
    private clock: Clock,
    private worker: Run,
    /** names the Worker that is live; a copy belongs to the one that made it */
    public version: () => string,
    private on = true,
  ) {
    this.counted = clock.now;
  }

  async purge(o: {
    tags?: string[];
    purgeEverything?: boolean;
  }): Promise<CachePurgeResult> {
    const { clock } = this;
    this.tries = Math.min(
      25,
      this.tries + ((clock.now - this.counted) / 60_000) * 5,
    );
    this.counted = clock.now;
    await clock.sleep(40);
    if (this.refuse || this.tries < 1) {
      this.purges.refused++;
      return { success: false, errors: [{ code: 1, message: "slow down" }] };
    }
    this.tries--;
    this.purges.taken++;
    const version = this.version();
    const gone = new Set(o.tags?.map((t) => t.toLowerCase()));
    // "success" is that it was taken: it is done everywhere a moment later
    clock.at(clock.now + 150, () => {
      for (const place of this.kept.values())
        for (const [name, copies] of place)
          if (name.startsWith(`${version} `))
            place.set(
              name,
              copies.filter(
                (c) => !o.purgeEverything && !c.tags.some((t) => gone.has(t)),
              ),
            );
    });
    return { success: true, errors: [] };
  }

  private find(place: string, name: string, req: Request) {
    return this.kept
      .get(place)
      ?.get(name)
      ?.find((c) => c.until > this.clock.now && same(c, req));
  }
  private keep(place: string, name: string, copy: Copy) {
    const at = this.kept.get(place) ?? new Map<string, Copy[]>();
    this.kept.set(place, at);
    const others = (at.get(name) ?? []).filter(
      (c) => JSON.stringify(c.vary) !== JSON.stringify(copy.vary),
    );
    at.set(name, [...others, copy]);
  }

  async fetch(req: Request, place: string): Promise<Answer> {
    const { clock } = this;
    const { pathname, search } = new URL(req.url);
    if (!this.on || (req.method !== "GET" && req.method !== "HEAD"))
      return answer("worker", await this.worker(req));
    // not the host, not the cookie
    const name = `${this.version()} ${pathname}${search}`;
    await clock.sleep(5);
    const near = this.find(place, name, req);
    if (near) return answer("near", near);

    await clock.sleep(60);
    const far = this.find("", name, req);
    if (far) {
      await clock.sleep(60);
      this.keep(place, name, far);
      return answer("far", far);
    }
    // everyone who asks for the same at once waits for one answer
    const already = await this.coming.get(name);
    if (already && same(already, req)) return answer("far", already);

    let done: (c: Copy | null) => void = () => {};
    this.coming.set(name, new Promise((r) => (done = r)));
    const res = await this.worker(req);
    const secs = keptFor(req, res);
    const headers = [...res.headers].filter(
      ([k]) => k !== "cache-tag" && k !== "cloudflare-cdn-cache-control",
    );
    const copy: Copy = {
      vary: (res.headers.get("vary") ?? "")
        .split(",")
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean)
        .map((v) => [v, req.headers.get(v)]),
      tags: (res.headers.get("cache-tag") ?? "").toLowerCase().split(","),
      until: clock.now + secs * 1000,
      status: res.status,
      headers,
      body: await res.text(),
    };
    if (secs) this.keep("", name, copy);
    done(secs ? copy : null);
    this.coming.delete(name);
    await clock.sleep(60);
    if (secs) this.keep(place, name, copy);
    return answer("worker", copy);
  }
}

const same = (c: Copy, req: Request) =>
  c.vary.every(([k, v]) => req.headers.get(k) === v);

async function answer(
  from: Answer["from"],
  res: Response | Copy,
): Promise<Answer> {
  const body = res instanceof Response ? await res.text() : res.body;
  return { from, status: res.status, headers: new Headers(res.headers), body };
}

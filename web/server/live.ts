// Tells every open tab that a new release is live (ADR 0015). One Durable Object holds the tabs' WebSockets and sleeps
// between releases: a sleeping socket costs nothing, where a server-sent event stream would keep the object awake all day.
// It says which release is live and nothing else; the tab then asks for its page again, like anyone.
import type { Env } from "./core";
import { AGAIN, PURGE, stepOf } from "./edge-cache";

export const BOARD = "board";
const VERSION = "version";
/** tag -> when it changed: copies in Cloudflare's cache that have to be thrown away once more (edge-cache.ts) */
const OWED = "owed:";
/** the site's own address, to ask it for that */
const SITE = "site";
/** Cloudflare gives back one try every 12 seconds. */
const REFUSED = 12_000;
const say = (version: string) => JSON.stringify({ version });

export class LiveBoard {
  constructor(
    private ctx: DurableObjectState,
    private env: Env,
  ) {
    // answered without waking up
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  async fetch(req: Request): Promise<Response> {
    const { pathname, origin } = new URL(req.url);
    if (pathname === PURGE)
      return this.owe(origin, (await req.json()) as string[]);
    if (req.method === "POST") return this.tell(await req.text());
    const { 0: tab, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours);
    // whoever was away hears what they missed
    const version = await this.ctx.storage.get<string>(VERSION);
    if (version) ours.send(say(version));
    return new Response(null, { status: 101, webSocket: tab });
  }

  private async tell(version: string) {
    await this.ctx.storage.put(VERSION, version);
    const tabs = this.ctx.getWebSockets();
    for (const t of tabs)
      try {
        t.send(say(version));
      } catch {
        // closed a moment ago
      }
    return Response.json({ tabs: tabs.length });
  }

  /** One alarm for everything that is owed, so many changes at once cost few of the account's tries. */
  private async owe(site: string, tags: string[]) {
    const { storage } = this.ctx;
    const now = Date.now();
    await storage.put(SITE, site);
    for (let i = 0; i < tags.length; i += 128)
      await storage.put(
        Object.fromEntries(
          tags.slice(i, i + 128).map((t) => [OWED + t, now] as const),
        ),
      );
    if ((await storage.getAlarm()) === null)
      await storage.setAlarm(now + AGAIN);
    return new Response("ok");
  }

  async alarm() {
    const { storage } = this.ctx;
    const owed = await storage.list<number>({ prefix: OWED });
    // turned off since: there are no copies
    if (!stepOf(this.env)) {
      for (const k of owed.keys()) await storage.delete(k);
      return;
    }
    const due = [...owed].filter(([, at]) => at + AGAIN <= Date.now());
    let wait = 0;
    if (due.length) {
      const site = await storage.get<string>(SITE);
      const done = await this.again(
        `${site}${PURGE}`,
        due.map(([k]) => k.slice(OWED.length)),
      ).catch((e) => {
        console.error("copies not thrown away again yet", e);
        return false;
      });
      if (!done) wait = REFUSED;
      // one that changed again meanwhile is still owed
      else
        for (const [k, at] of due)
          if ((await storage.get(k)) === at) await storage.delete(k);
    }
    const left = [...(await storage.list<number>({ prefix: OWED })).values()];
    if (left.length)
      await storage.setAlarm(
        Math.max(Math.min(...left) + AGAIN, Date.now() + wait),
      );
  }

  private async again(url: string, tags: string[]) {
    const res = await this.env.WORKER_SELF_REFERENCE!.fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.env.RELEASE_KEY}` },
      body: JSON.stringify(tags),
    });
    return res.ok;
  }

  /** Tabs only listen. */
  webSocketMessage() {}
  webSocketClose(ws: WebSocket) {
    try {
      ws.close();
    } catch {
      // closed from their side already
    }
  }
}

const object = (env: Env) =>
  env.LIVE.get(env.LIVE.idFromName(BOARD), { locationHint: "apac" });

/** GET /api/live: a tab starts listening. Only from our own pages, which a browser vouches for with Origin. */
export function listen(req: Request, env: Env): Response | Promise<Response> {
  if (req.headers.get("upgrade")?.toLowerCase() !== "websocket")
    return new Response("Expected a WebSocket.", { status: 426 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Not from this site.", { status: 403 });
  return object(env).fetch(req);
}

/** Tells every open tab; returns how many there were. */
export async function tell(env: Env, version: string): Promise<number> {
  const res = await object(env).fetch("https://live/", {
    method: "POST",
    body: version,
  });
  return ((await res.json()) as { tabs: number }).tabs;
}

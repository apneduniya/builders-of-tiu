// Tells every open tab that a new release is live (ADR 0015). One Durable Object holds the tabs' WebSockets and sleeps
// between releases: a sleeping socket costs nothing, where a server-sent event stream would keep the object awake all day.
// It says which release is live and nothing else; the tab then asks for its page again, like anyone.
import type { Env } from "./core";

export const BOARD = "board";
const VERSION = "version";
const say = (version: string) => JSON.stringify({ version });

export class LiveBoard {
  constructor(private ctx: DurableObjectState) {
    // answered without waking up
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  async fetch(req: Request): Promise<Response> {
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

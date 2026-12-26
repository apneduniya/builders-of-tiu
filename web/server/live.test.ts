import { describe, expect, test } from "bun:test";
import type { Env } from "./core";
import { listen } from "./live";

const env = {
  LIVE: {
    idFromName: (n: string) => n,
    get: () => ({ fetch: async () => new Response("listening") }),
  },
} as unknown as Env;
const ask = (headers: Record<string, string>) =>
  listen(new Request("https://buildersof.tech/api/live", { headers }), env);

describe("listening for releases", () => {
  test("a WebSocket from our own page", async () => {
    const res = await ask({
      upgrade: "websocket",
      origin: "https://buildersof.tech",
    });
    expect(await res.text()).toBe("listening");
  });
  test("nothing else", async () => {
    expect((await ask({ origin: "https://buildersof.tech" })).status).toBe(426);
    expect((await ask({ upgrade: "websocket" })).status).toBe(403);
    expect(
      (await ask({ upgrade: "websocket", origin: "https://evil.example" }))
        .status,
    ).toBe(403);
  });
});

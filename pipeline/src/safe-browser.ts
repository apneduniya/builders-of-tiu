// A headless browser for pages we don't trust (students' live sites). Everything it loads, WebSockets included, goes
// through a small local proxy that only opens HTTPS connections to public addresses, and connects to the very address
// it checked, so a page can't reach this server, its private network or a rebinding DNS name.
import { lookup } from "node:dns/promises";
import { createServer, connect as dial } from "node:net";
import { type Browser, chromium } from "playwright-core";
import { privateAddress } from "./favicons";

export async function filterProxy(): Promise<{ port: number; close: () => void }> {
  const server = createServer((client) => {
    client.on("error", () => client.destroy());
    client.setTimeout(30_000, () => client.destroy());
    client.once("data", async (head) => {
      const m = head.toString("latin1").match(/^CONNECT ([a-z0-9.-]+):443 HTTP\/1\.[01]\r\n/i);
      if (!m) return client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      client.pause();
      const addrs = await lookup(m[1]!, { all: true }).catch(() => []);
      if (!addrs.length || addrs.some((a) => privateAddress(a.address))) return client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      const up = dial({ host: (addrs.find((a) => a.family === 4) ?? addrs[0]!).address, port: 443 }, () => {
        client.write("HTTP/1.1 200 OK\r\n\r\n");
        client.pipe(up).pipe(client);
      });
      up.setTimeout(30_000, () => up.destroy());
      up.on("error", () => client.destroy());
      up.on("close", () => client.destroy());
      client.on("close", () => up.destroy());
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { port: (server.address() as { port: number }).port, close: () => server.close() };
}

export async function safeBrowser(): Promise<{ browser: Browser; close: () => Promise<void> }> {
  const proxy = await filterProxy();
  const browser = await chromium.launch({
    proxy: { server: `http://127.0.0.1:${proxy.port}`, bypass: "<-loopback>" },
    args: ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp", "--disable-quic"],
  });
  return {
    browser,
    close: async () => {
      await browser.close();
      proxy.close();
    },
  };
}

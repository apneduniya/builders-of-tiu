// The built site for the browser tests: Next's own server, with each page finished as the Worker finishes it
// (src/lib/first-paint.ts, src/lib/browser-copy.ts), so the tests see what visitors see. Run by playwright.config.ts: bun test/site/serve.ts <port>
import { join } from "node:path";
import {
  askFirst,
  named,
  plainly,
  unchanged,
} from "../../src/lib/browser-copy";
import { painted } from "../../src/lib/first-paint";

const web = join(import.meta.dir, "..", "..");
const port = Number(process.argv[2]);
const { default: sheets, code } = await import(
  join(web, ".next", "sheets.mjs")
);

const next = Bun.spawn(
  [
    "node",
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port + 1),
  ],
  { cwd: web, stdio: ["ignore", "inherit", "inherit"] },
);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    next.kill();
    process.exit();
  });
next.exited.then((code) => process.exit(code ?? 1));

const ask = async (req: Request) => {
  const url = new URL(req.url);
  url.port = String(port + 1);
  const { method, headers: given, body } = plainly(req);
  const headers = new Headers(given);
  headers.set("accept-encoding", "identity");
  const drawn = await fetch(url, { method, headers, body, redirect: "manual" });
  const res = unchanged(req, await named(drawn, code));
  return askFirst(await painted(res, sheets), url.pathname);
};
// the port opens once Next answers, which is what Playwright waits for
while (!(await fetch(`http://127.0.0.1:${port + 1}/`).catch(() => null)))
  await Bun.sleep(100);
Bun.serve({ port, hostname: "127.0.0.1", idleTimeout: 120, fetch: ask });

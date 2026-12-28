// The built site for the browser tests: Next's own server, with each page finished as the Worker finishes it
// (src/lib/first-paint.ts, src/lib/browser-copy.ts), so the tests see what visitors see. Run by playwright.config.ts: bun test/site/serve.ts <port>
import { join } from "node:path";
import { askFirst, ifChanged } from "../../src/lib/browser-copy";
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

const fromNext = (req: Request) => {
  const url = new URL(req.url);
  url.port = String(port + 1);
  const headers = new Headers(req.headers);
  headers.set("accept-encoding", "identity");
  return fetch(url, {
    method: req.method,
    headers,
    body: req.body,
    redirect: "manual",
  });
};
const ask = async (req: Request) =>
  askFirst(
    await painted(await ifChanged(req, fromNext, code), sheets),
    new URL(req.url).pathname,
  );
// the port opens once Next answers, which is what Playwright waits for
while (!(await fetch(`http://127.0.0.1:${port + 1}/`).catch(() => null)))
  await Bun.sleep(100);
Bun.serve({ port, hostname: "127.0.0.1", idleTimeout: 120, fetch: ask });

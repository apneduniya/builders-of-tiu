import { expect, test } from "bun:test";
import { firstPaint, painted } from "./first-paint";

const page = `<html><head><link rel="preload" href="/f.woff2" as="font"/><link rel="preload" as="image" href="/me.webp"/><link rel="stylesheet" href="/a.css" data-precedence="next"/><link rel="preload" href="/late.css" as="style"/><link rel="preload" as="script" fetchPriority="low" href="/r.js"/><script src="/b.js" async=""></script></head><body><p>$& hi</p><script src="/r.js" id="_R_" async=""></script></body></html>`;

test("the page carries its CSS and starts its scripts itself", () => {
  const [head, body] = firstPaint(page, { "/a.css": ".a{b:$&}" }).split(
    "</head>",
  );
  expect(head).toBe(
    '<html><head><link rel="preload" href="/f.woff2" as="font"/><style>.a{b:$&}</style><link rel="stylesheet" href="/a.css" data-precedence="next" media="not all" disabled=""/>',
  );
  expect(body).toContain('[["/b.js"],["/r.js","_R_"]]');
  expect(body).not.toContain("<script src=");
  expect(body).toContain("$& hi");
  expect(body).toEndWith("</script></body></html>");
});

test("a stylesheet it doesn't know is left for the browser to fetch", () => {
  expect(firstPaint(page, {})).toContain(
    '<link rel="stylesheet" href="/a.css" data-precedence="next"/>',
  );
});

test("a page without stylesheets or scripts is left alone", () => {
  const plain = "<html><body>hi</body></html>";
  expect(firstPaint(plain, {})).toBe(plain);
});

test("a script that is lost is asked for again, in its own place, and at once when the line is back", () => {
  const html = firstPaint(page, {});
  const start = html
    .slice(html.lastIndexOf("<script>") + 8)
    .split("</script>")[0]!;
  type Tag = {
    src: string;
    id?: string;
    onerror(e: object): void;
    replaceWith(t: Tag): void;
  };
  const head: Tag[] = [];
  const document = {
    hidden: true,
    head: { appendChild: (t: Tag) => head.push(t) },
    createElement: () =>
      ({
        replaceWith(t: Tag) {
          head[head.indexOf(this as Tag)] = t;
        },
      }) as Tag,
  };
  let timers: { run?: () => void; ms: number }[] = [];
  const online = new Set<(e: object) => void>();
  new Function(
    "document",
    "setTimeout",
    "clearTimeout",
    "addEventListener",
    "removeEventListener",
    start,
  )(
    document,
    (run: () => void, ms: number) => timers.push({ run, ms }),
    (id: number) => {
      if (id) timers[id - 1]!.run = undefined;
    },
    (_: string, f: () => void) => online.add(f),
    (_: string, f: () => void) => online.delete(f),
  );
  const asked = () => head.map((t) => t.src);
  expect(asked()).toEqual(["/b.js", "/r.js"]);

  let heard = 0;
  const lose = () => {
    timers = [];
    head[1]!.onerror({ stopImmediatePropagation: () => heard++ });
    return timers[0];
  };
  const waits: number[] = [];
  for (let t = lose(); t; t = lose()) {
    const was = head[1];
    waits.push(t.ms);
    t.run!();
    expect(head[1]).not.toBe(was);
    expect(head[1]!.id).toBe("_R_");
    expect(asked()).toEqual(["/b.js", "/r.js"]);
    expect(online.size).toBe(0);
  }
  expect(waits).toEqual([1000, 2000, 4000, 8000, 16000, 32000]);
  expect(heard).toBe(7);

  // out of tries, but the browser says the line is back: once more, and the count starts again
  const last = head[1];
  for (const f of online) f({});
  expect(head[1]).not.toBe(last);
  expect(lose()!.ms).toBe(1000);
  // and while one is still waiting, it is asked for once, not twice
  for (const f of online) f({});
  expect(timers[0]!.run).toBeUndefined();
});

test("only pages are touched, and they keep their status and headers", async () => {
  const data = new Response(page, {
    headers: { "Content-Type": "text/x-component" },
  });
  expect(await painted(data, {})).toBe(data);
  const lost = await painted(
    new Response(page, {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": "9",
        ETag: "x",
      },
    }),
    { "/a.css": ".a{}" },
  );
  expect(lost.status).toBe(404);
  expect(lost.headers.get("etag")).toBe("x");
  expect(lost.headers.get("content-length")).toBeNull();
  expect(await lost.text()).toContain("<style>.a{}</style>");
});

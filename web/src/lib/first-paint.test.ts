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

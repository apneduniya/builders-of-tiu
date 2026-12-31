import { expect, spyOn, test } from "bun:test";
import { askFirst, ifChanged } from "./browser-copy";

const rule = (cacheControl: string, status = 200, path = "/") =>
  askFirst(
    new Response(status === 304 ? null : "page", {
      status,
      headers: { "cache-control": cacheControl, etag: '"a"' },
    }),
    path,
  );

test("what Next says to a CDN never reaches a browser", async () => {
  for (const next of [
    "s-maxage=31536000",
    "s-maxage=31536000, stale-while-revalidate=2592000",
  ]) {
    const res = rule(next);
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate",
    );
    expect(res.headers.get("etag")).toBe('"a"');
    expect(await res.text()).toBe("page");
  }
});

test("a short 'nothing changed' carries the new rule to the copy it is about", () => {
  const res = rule("s-maxage=31536000, stale-while-revalidate=2592000", 304);
  expect(res.status).toBe(304);
  expect(res.headers.get("cache-control")).not.toContain("stale");
});

test("a rule meant for browsers stays", () => {
  for (const own of [
    "public, max-age=86400, s-maxage=600, stale-while-revalidate=604800",
    "public, max-age=31536000, immutable",
    "private, no-store",
  ])
    expect(rule(own).headers.get("cache-control")).toBe(own);
});

test("a badge and the feed are kept for an hour, a 'not found' never", () => {
  const next = "s-maxage=31536000, stale-while-revalidate=2592000";
  const at = (path: string, status = 200) =>
    rule(next, status, path).headers.get("cache-control");
  const ask = "public, max-age=0, must-revalidate";
  const hour = "public, max-age=3600";
  expect(at("/u/a.b-c/badge.png")).toBe(hour);
  expect(at("/u/a.b-c/p/snip/badge.png")).toBe(hour);
  expect(at("/u/a.b-c/badge.png", 304)).toBe(hour);
  expect(at("/activity.xml")).toBe(hour);
  // Next gives a drawn picture this rule
  expect(rule(ask, 200, "/u/a/badge.png").headers.get("cache-control")).toBe(
    hour,
  );
  expect(at("/u/a/badge.png", 404)).toBe(ask);
  for (const path of ["/", "/u/a/", "/activity/", "/u/a/opengraph-image"])
    expect(at(path)).toBe(ask);
});

/** What the Worker does with one address: drawn anew each time, as Next would. */
const site =
  (body: string, { type = "text/html; charset=utf-8", code = "1" } = {}) =>
  async (has?: string, method = "GET", init: ResponseInit = {}) => {
    const drawn = new Response(body, {
      ...init,
      headers: {
        "content-type": type,
        "cache-control": "s-maxage=31536000",
        "content-length": String(body.length),
        "x-frame-options": "DENY",
        vary: "RSC",
        etag: `"next-${Math.random()}"`,
        ...init.headers,
      },
    });
    const headers: HeadersInit = has ? { "if-none-match": has } : {};
    const req = new Request("https://x.test/", { method, headers });
    return ifChanged(req, async () => drawn, code);
  };
const tagOf = async (res: Promise<Response>) =>
  (await res).headers.get("etag") as string;

test("what the browser already has isn't sent again, and keeps its headers", async () => {
  const page = site("page");
  const first = await page();
  expect([first.status, await first.text()]).toEqual([200, "page"]);
  const tag = first.headers.get("etag")!;
  const again = await page(tag);
  expect([again.status, await again.text()]).toEqual([304, ""]);
  for (const h of ["etag", "vary", "cache-control", "x-frame-options"])
    expect(again.headers.get(h), h).toBe(first.headers.get(h));
  expect(again.headers.has("content-length")).toBe(false);
});

test("weak names, lists and * count; other names don't", async () => {
  const page = site("page");
  const tag = await tagOf(page());
  for (const has of [`W/${tag}`, `"x", W/${tag}`, `"x",${tag} , "y"`, "*"])
    expect((await page(has)).status, has).toBe(304);
  for (const has of ['"x"', 'W/"x", "y"', tag.replaceAll('"', "")])
    expect((await page(has)).status, has).toBe(200);
});

test("a change on the page, or new code, sends it again", async () => {
  const tag = await tagOf(site("page")());
  expect((await site("page, edited")(tag)).status).toBe(200);
  expect((await site("page", { code: "2" })(tag)).status).toBe(200);
  // the Worker writes nothing into these, so a deploy leaves them as they are
  const json = (code: string) => site("{}", { type: "application/json", code });
  expect((await json("2")(await tagOf(json("1")()))).status).toBe(304);
});

test("a page and the data for it are never taken for each other", async () => {
  const html = site("same");
  const rsc = site("same", { type: "text/x-component" });
  expect((await rsc(await tagOf(html()))).status).toBe(200);
  expect((await html(await tagOf(rsc()))).status).toBe(200);
});

test("anything but a page that is there is left alone", async () => {
  const page = site("page");
  for (const status of [404, 500])
    expect((await page("*", "GET", { status })).status).toBe(status);
  const moved = { status: 308, headers: { location: "/a/" } };
  expect((await page("*", "GET", moved)).headers.get("location")).toBe("/a/");
  for (const method of ["POST", "HEAD"])
    expect((await page("*", method)).status).toBe(200);
  const own = { headers: { "cache-control": "private, no-store" } };
  expect(await tagOf(page(undefined, "GET", own))).toStartWith('"next-');
});

test("Next doesn't hear what the browser has, or it would compare with names of its own", async () => {
  const headers = { "if-none-match": "*", rsc: "1" };
  let heard: Request | undefined;
  await ifChanged(
    new Request("https://x.test/a/", { headers }),
    async (req) => {
      heard = req;
      return new Response("a");
    },
    "",
  );
  expect(heard!.url).toBe("https://x.test/a/");
  expect(heard!.headers.has("if-none-match")).toBe(false);
  expect(heard!.headers.get("rsc")).toBe("1");
});

test("whatever goes wrong, the visitor gets the whole answer as Next gives it", async () => {
  const log = spyOn(console, "error").mockImplementation(() => {});
  const req = new Request("https://x.test/", {
    headers: { "if-none-match": "*" },
  });
  const whole = () => new Response("whole", { headers: { etag: '"next"' } });
  const broken = () => {
    let sent = 0;
    return new Response(
      new ReadableStream({
        pull(c) {
          if (sent++) c.error(new Error("broke off"));
          else c.enqueue(new TextEncoder().encode("who"));
        },
      }),
    );
  };
  const got = async (first: () => Response) => {
    const answers = [first, whole];
    const res = await ifChanged(req, async () => answers.shift()!(), "");
    return [
      res.status,
      await res.text(),
      res.headers.get("etag"),
      answers.length,
    ];
  };
  // the first answer breaks off halfway: asked again
  expect(await got(broken)).toEqual([200, "whole", '"next"', 0]);
  const digest = spyOn(crypto.subtle, "digest").mockRejectedValue(new Error());
  expect(await got(whole)).toEqual([200, "whole", '"next"', 0]);
  digest.mockRestore();
  // and if Next itself can't answer, that is what is said, as before
  const down = ifChanged(
    req,
    async () => {
      throw new Error("down");
    },
    "",
  );
  await expect(down).rejects.toThrow("down");
  expect(log).toHaveBeenCalledTimes(3);
  log.mockRestore();
});

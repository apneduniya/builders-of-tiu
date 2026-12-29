// Makes a page draw as soon as its HTML arrives (docs/adr/0016-first-paint.md). Next's page waits for nine stylesheets, and
// its scripts often run before anything shows. Here:
//   1. the page carries its stylesheets itself (scripts/sheets.ts), so drawing waits only for the HTML and the fonts;
//   2. its scripts are asked for once the first frame is on screen and its fonts are in, so they never hold either up.
// React still finds its stylesheets and scripts by the addresses it knows. The Worker does this to every page it answers with
// (worker.ts), and so does the server the browser tests run against (test/site/serve.ts).

/** Each stylesheet's address, and what a page carries in its place. */
export type Sheets = Record<string, string>;

const SHEET = /<link rel="stylesheet" href="([^"]+)"[^>]*\/>/g;
const SCRIPT = /<script src="([^"]+)"(?: id="([^"]+)")? async=""><\/script>/g;
/** Next asks for these ahead of the page's own text; none is needed to draw it, and photos are found in the page anyway */
const HURRY =
  /<link rel="preload" (?:as="(?:script|image)"[^>]*|href="[^"]+" as="style")\/>/g;

// Runs at the end of the page; js is [address, id]. A hidden tab is never drawn, so there it doesn't wait for a frame,
// and nothing here waits for ever. A script the line loses is asked for again after 1, 2, 4... s, six times, and whenever the
// browser is back online: React needs nearly all of them to start. Its tag stays until the next one takes its place, and
// nobody else hears of the loss, so Next's own loader waits for ours instead of giving up after its second try.
const START = `(function(d,js){var on;
function ask(){if(on)return;on=1;
js.forEach(function(j){add(j,0)})}
function add(j,n,old){var s=d.createElement("script");s.src=j[0];s.async=true;if(j[1])s.id=j[1];
s.onerror=function(e){e.stopImmediatePropagation();
function again(e){clearTimeout(t);removeEventListener("online",again);add(j,e?0:n+1,s)}
var t=n<6&&setTimeout(again,1000<<n);addEventListener("online",again)};
old?old.replaceWith(s):d.head.appendChild(s)}
function drawn(){d.fonts?d.fonts.ready.then(ask):ask()}
if(d.hidden)ask();else try{new PerformanceObserver(function(l,o){if(l.getEntriesByName("first-contentful-paint").length){o.disconnect();drawn()}}).observe({type:"paint",buffered:true})}catch(e){requestAnimationFrame(function(){setTimeout(drawn)})}
setTimeout(ask,2000)
})(document,JS)`.replaceAll("\n", "");

export function firstPaint(html: string, sheets: Sheets): string {
  const scripts = [...html.matchAll(SCRIPT)].map((m) =>
    [m[1], m[2]].filter(Boolean),
  );
  const end = html.lastIndexOf("</body>");
  if (!scripts.length || end < 0 || !html.includes('<link rel="stylesheet"'))
    return html;
  const start = START.replace("JS", () => JSON.stringify(scripts));
  return `${html.slice(0, end)}<script>${start}</script>${html.slice(end)}`
    .replace(HURRY, "")
    .replace(SCRIPT, "")
    .replace(SHEET, (link, href: string) =>
      // the address stays for React, switched off: the browser doesn't fetch it, and React doesn't ask for it again.
      // Chrome looks ahead for files to fetch and doesn't know "disabled" there, only a media that never fits
      sheets[href] === undefined
        ? link
        : `<style>${sheets[href]}</style><link rel="stylesheet" href="${href}" data-precedence="next" media="not all" disabled=""/>`,
    );
}

/** The same for an answer; anything but a page passes through untouched. */
export async function painted(res: Response, sheets: Sheets) {
  if (!res.body || !res.headers.get("content-type")?.startsWith("text/html"))
    return res;
  const page = new Response(firstPaint(await res.text(), sheets), res);
  page.headers.delete("content-length");
  return page;
}

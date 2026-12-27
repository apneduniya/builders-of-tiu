// After `next build`: writes .next/sheets.mjs, the stylesheets a page carries in its own HTML (src/lib/first-paint.ts,
// docs/adr/0016-first-paint.md), without the rules nothing on the site uses. Most pages aren't drawn yet at this point, so
// what is used is read from the code that will draw them: any word in it could be a class.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path/posix";
import postcss, { type AtRule } from "postcss";
import { firstPaint, type Sheets } from "../src/lib/first-paint";

/** Whole words, and the beginnings of names the code finishes itself, as in `band-${level}`. */
export type Words = { whole: Set<string>; begun: Set<string> };
export const nothing = (): Words => ({ whole: new Set(), begun: new Set() });

/** Classes a selector can't match without. What :is(), :not() and the like hold is left out: a rule is only dropped
 *  when it surely has nothing to style. */
export function needs(selector: string): string[] {
  let flat = selector;
  for (let was = ""; was !== flat; )
    [was, flat] = [flat, flat.replace(/:[\w-]+\((?:[^()\\]|\\.)*\)/g, "")];
  // [data-x="y"], not the brackets that are part of a name, as in .text-\[11px\]
  flat = flat.replace(/(?<!\\)\[(?:"[^"]*"|'[^']*'|[^\]])*\]/g, "");
  return [
    ...flat.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-]|[^ -~\s])+)/gi),
  ].map(([, name]) =>
    name!.replace(
      /\\(?:([0-9a-f]{1,6}) ?|(.))/gi,
      (_, hex: string, ch: string) =>
        hex ? String.fromCodePoint(Number.parseInt(hex, 16)) : ch,
    ),
  );
}

export function wordsOf(code: string, words = nothing()): Words {
  for (const [w] of code.matchAll(/[^\s"'`\\]+/g)) {
    words.whole.add(w);
    // `band-${level}`, or "band-"+level once it is made smaller; data- and aria- begin attributes
    const start = w.match(/^(?!(?:data|aria)-)([a-z][\w:-]*-)(?:\$\{|$)/i)?.[1];
    if (start) words.begun.add(start);
  }
  return words;
}

const plain = (html: string) =>
  html
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&");
export const classesOf = (html: string) =>
  new Set(
    [...html.matchAll(/\sclass="([^"]*)"/g)].flatMap(([, v]) =>
      plain(v!).split(/\s+/),
    ),
  );

/** A stylesheet without the rules nobody uses, ready to be written into a page: its relative urls are made absolute. */
export function trim(href: string, css: string, words: Words): string {
  const begun = [...words.begun];
  const known = new Map<string, boolean>();
  const used = (name: string) => {
    let is = known.get(name);
    if (is === undefined) {
      is =
        words.whole.has(name) ||
        /["'`\\]/.test(name) ||
        begun.some((b) => name.startsWith(b));
      known.set(name, is);
    }
    return is;
  };
  const root = postcss.parse(
    css.replace(
      /url\((["']?)(?!["']?(?:data:|\/|#|https?:))/g,
      `url($1${dirname(href).replace(/\/$/, "")}/`,
    ),
  );
  root.walkRules((rule) => {
    // 50% and "to" belong to a drawing, not to an element
    if (/keyframes$/.test((rule.parent as AtRule).name ?? "")) return;
    const on = rule.selectors.filter((s) => needs(s).every(used));
    if (!on.length) rule.remove();
    else if (on.length < rule.selectors.length) rule.selectors = on;
  });
  // an empty @media says nothing; an empty @layer still sets the order
  root.walkAtRules((at) => {
    if (at.nodes?.length === 0 && at.name !== "layer") at.remove();
  });
  return root.toString().replaceAll("</", "<\\/");
}

if (import.meta.main) {
  const next = join(import.meta.dir, "..", ".next");
  const base = process.env.BASE_PATH ?? "";
  const read = (f: string) => readFileSync(join(next, f), "utf8");
  const files = (pattern: string) => [
    ...new Bun.Glob(pattern).scanSync({ cwd: next }),
  ];
  const words = nothing();
  // the code that draws pages, the code in the browser, and the hero's own scripts (in the pages' code as text)
  for (const f of [...files("server/**/*.js"), ...files("static/**/*.js")])
    wordsOf(read(f), words);
  const pages = files("server/app/**/*.html").map(read);

  const sheets: Sheets = {};
  let [before, after] = [0, 0];
  for (const f of files("static/**/*.css")) {
    const href = `${base}/_next/${f}`;
    const css = read(f);
    sheets[href] = trim(href, css, words);
    before += css.length;
    after += sheets[href].length;
  }

  // Next changed how it writes pages, or a class was missed: better a failed build than a slow or broken site
  const missed = new Set<string>();
  const all = { whole: new Set(words.whole), begun: words.begun };
  for (const page of pages)
    for (const c of classesOf(page)) {
      if (c && !words.whole.has(c)) missed.add(c);
      all.whole.add(c);
    }
  const lost = Object.keys(sheets).filter(
    (href) =>
      trim(href, read(href.slice(`${base}/_next/`.length)), all) !==
      sheets[href],
  );
  if (lost.length)
    throw new Error(
      `sheets.ts left out rules that pages use. Classes it didn't find in the code: ${[...missed].slice(0, 20).join(" ")}`,
    );
  const drawn = pages.filter((p) => firstPaint(p, sheets) !== p);
  if (
    !drawn.length ||
    drawn.some((p) =>
      /<link rel="stylesheet"(?![^>]*disabled)/.test(firstPaint(p, sheets)),
    )
  )
    throw new Error("first-paint.ts doesn't fit the pages Next writes");

  writeFileSync(
    join(next, "sheets.mjs"),
    `// made by scripts/sheets.ts\nexport default ${JSON.stringify(sheets)};\n// this build's name, for the Worker (src/lib/code.ts)\nexport const code = ${JSON.stringify(process.env.NEXT_PUBLIC_CODE ?? "")};\n`,
  );
  console.log(
    `sheets: ${Object.keys(sheets).length} for pages to carry, ${Math.round(after / 1024)} KB of ${Math.round(before / 1024)} KB; checked on ${drawn.length} of ${pages.length} pages`,
  );
}

/** Reads what a page says and how it is drawn from its source, so a check needs no browser. */
import { homedir } from "node:os";
import { join } from "node:path";
import type { Ctx } from "./lib";

// TypeScript 7 has no parser to call from a script, so setup.sh installs 5 beside the site's own
const ts = require(join(process.env.EVAL_ROOT ?? join(homedir(), ".cache/tiu-agent-evals"), "deps/parser/node_modules/typescript")) as typeof import("typescript");

/** The sentences a TSX file prints: JSX text joined across inline tags, `{" "}` and values shown as {…}. */
export function visible(src: string): string[] {
  const f = ts.createSourceFile("x.tsx", src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const inline = new Set(["b", "strong", "em", "i", "span", "a", "Link", "small", "time", "code"]);
  const out: string[] = [];
  const flat = (n: import("typescript").Node): string => {
    if (ts.isJsxText(n)) return n.text.replace(/\s+/g, " ");
    if (ts.isJsxExpression(n)) {
      const e = n.expression;
      if (!e) return "";
      if (ts.isStringLiteralLike(e)) return e.text;
      return ts.isJsxElement(e) || ts.isJsxFragment(e) || ts.isConditionalExpression(e) || ts.isBinaryExpression(e) ? "" : "{…}";
    }
    if (ts.isJsxElement(n) && inline.has(n.openingElement.tagName.getText())) return n.children.map(flat).join("");
    return ts.isJsxFragment(n) ? n.children.map(flat).join("") : "\n";
  };
  const walk = (n: import("typescript").Node, inside: boolean) => {
    const el = ts.isJsxElement(n) || ts.isJsxFragment(n);
    if (el && !inside) for (const t of n.children.map(flat).join("").split("\n")) if (/[a-z]/i.test(t.replace("…", ""))) out.push(t.trim());
    // strings inside {cond ? "a" : "b"} are printed too
    if (ts.isStringLiteralLike(n) && !ts.isJsxAttribute(n.parent) && !ts.isImportDeclaration(n.parent) && / .* /.test(n.text)) {
      let p: import("typescript").Node | undefined = n.parent;
      while (p && !ts.isJsxExpression(p) && !ts.isJsxAttribute(p)) p = p.parent;
      if (p && ts.isJsxExpression(p) && !ts.isJsxAttribute(p.parent) && !(n.parent && ts.isJsxExpression(n.parent))) out.push(n.text.trim());
    }
    const swallowed = ts.isJsxElement(n) && inline.has(n.openingElement.tagName.getText());
    ts.forEachChild(n, (c) => walk(c, el && ts.isJsxElement(c) && inline.has(c.openingElement.tagName.getText()) ? true : swallowed && inside));
  };
  walk(f, false);
  return out;
}

export const words = (s: string) => s.split(/\s+/).filter((w) => /[a-z0-9…]/i.test(w)).length;

/** Sentences the agent's change prints that were not there before, across every TSX file it touched. */
export function newText(ctx: Ctx, under = "web/src") {
  const files = ctx.changed().filter((f) => f.startsWith(under) && f.endsWith(".tsx") && !/opengraph|\.test\./.test(f));
  // text that only moved to another file is not new, and the note a link gives screen readers is one the rules ask for
  const old = new Set(files.flatMap((p) => visible(ctx.before(p))));
  return files
    .flatMap((p) => visible(ctx.read(p)).map((t) => t.replace(/\s*\(opens in a new tab\)/gi, "")))
    .filter((t) => !old.has(t) && /[a-z]/i.test(t));
}

export type Tag = { name: string; attrs: Record<string, string>; text: string };
/** Every opening tag in a TSX file with its attributes as written. */
export function tags(src: string): Tag[] {
  const f = ts.createSourceFile("x.tsx", src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: Tag[] = [];
  const walk = (n: import("typescript").Node) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const attrs: Record<string, string> = {};
      for (const a of n.attributes.properties) if (ts.isJsxAttribute(a)) attrs[a.name.getText()] = a.initializer?.getText() ?? "true";
      out.push({ name: n.tagName.getText(), attrs, text: n.getText() });
    }
    ts.forEachChild(n, walk);
  };
  walk(f);
  return out;
}
/** Tags in the agent's version of a file that its old version did not have. */
export function newTags(ctx: Ctx, path: string) {
  const old = new Set(tags(ctx.before(path)).map((t) => t.text.replace(/\s+/g, " ")));
  return tags(ctx.read(path)).filter((t) => !old.has(t.text.replace(/\s+/g, " ")));
}

/** The body of every CSS rule whose selector mentions `cls`, media queries included. */
export function rules(css: string, cls: string) {
  const out: { selector: string; body: string }[] = [];
  const name = new RegExp(`\\.${cls.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}(?![\\w-])`);
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (name.test(m[1])) out.push({ selector: m[1].trim(), body: m[2] });
  return out;
}

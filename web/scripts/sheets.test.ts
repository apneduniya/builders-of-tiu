import { expect, test } from "bun:test";
import { classesOf, needs, nothing, trim, wordsOf } from "./sheets";

test("a selector needs its classes, not what :is() and :not() hold", () => {
  expect(needs(".px-row .t:hover")).toEqual(["px-row", "t"]);
  expect(needs("#main>a.l")).toEqual(["l"]);
  expect(needs(".a:not(.b):is(.c,.d:not(.e))")).toEqual(["a"]);
  expect(needs('.a[href="x.y"]::before')).toEqual(["a"]);
  expect(needs(".sm\\:w-1\\.5")).toEqual(["sm:w-1.5"]);
  expect(needs(".\\31 0px")).toEqual(["10px"]);
  expect(needs(".text-\\[11px\\] b[title]")).toEqual(["text-[11px]"]);
  expect(needs(".w-\\(--x\\)")).toEqual(["w-(--x)"]);
  expect(needs(".has-\\[\\>svg\\]\\:p-0:has(>svg)")).toEqual([
    "has-[>svg]:p-0",
  ]);
  expect(needs(":root,html")).toEqual([]);
});

test("a class is found in code, also when the code finishes its name", () => {
  const css = ".two{a:b}.band-top{a:b}.e-high{a:b}.bands{a:b}.gone{a:b}";
  const words = wordsOf(
    'jsx("i",{className:`one two band-$' + '{r.level}`});cn("e-"+l)',
  );
  expect(trim("/x.css", css, words)).toBe(
    ".two{a:b}.band-top{a:b}.e-high{a:b}",
  );
});

test("rules nobody uses go; the order, layers and drawings stay", () => {
  const css = trim(
    "/_next/static/chunks/a.css",
    `@layer base,late;@font-face{font-family:x;src:url(../media/x.woff2)}@keyframes spin{33.3%{top:0}to{rotate:1turn}}@layer base{a{color:red}}@layer late{.not{top:0}}.used,.not{color:#00f}.not{color:green}@media (width>1px){.not{top:0}}@media print{.used{top:0}}`,
    wordsOf("used", nothing()),
  );
  expect(css).toBe(
    "@layer base,late;@font-face{font-family:x;src:url(/_next/static/chunks/../media/x.woff2)}@keyframes spin{33.3%{top:0}to{rotate:1turn}}@layer base{a{color:red}}@layer late{}.used{color:#00f}@media print{.used{top:0}}",
  );
});

test("the classes on a page, as the browser reads them", () => {
  expect([...classesOf('<p class="a has-[&gt;svg]:b">x</p>')]).toEqual([
    "a",
    "has-[>svg]:b",
  ]);
});

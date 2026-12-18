// Packages the static export for Cloudflare Pages at buildersof.tech:
//   dist/<BASE_PATH>/...   the site (at the root unless BASE_PATH is set)
//   dist/_headers  security + cache headers, with paths under /tiu
//   dist/_redirects  "/" -> BASE_PATH, only when the site lives under a path
import {
  cpSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";

const base = (process.env.BASE_PATH ?? "").replace(/\/$/, "");
if (!existsSync("out/index.html"))
  throw new Error("run `next build` first: out/ is missing");
rmSync("dist", { recursive: true, force: true });
cpSync("out", `dist${base}`, { recursive: true });
// Pages reads _headers/_redirects only at the deploy root
rmSync(`dist${base}/_headers`, { force: true });
const headers = readFileSync("public/_headers", "utf8")
  .replace(/^\/(?=[^\s]*$)/gm, (m) => m)
  .replace(/^(\/[^\s]*)$/gm, (line) =>
    line === "/*" ? line : `${base}${line}`,
  );
writeFileSync("dist/_headers", headers);
if (base)
  writeFileSync("dist/_redirects", `/ ${base}/ 302\n${base} ${base}/ 301\n`);
console.log(
  `packaged dist${base || "/"} with _headers${base ? " and _redirects" : ""}`,
);

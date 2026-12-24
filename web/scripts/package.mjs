// Packages the static export for Cloudflare Pages at buildersof.tech:
//   dist/<BASE_PATH>/...   the site (at the root unless BASE_PATH is set)
//   dist/_headers  security + cache headers, with paths under /tiu
//   dist/_redirects  "/" -> BASE_PATH when the site lives under a path, and removed people's old addresses -> the board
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
// written by the pipeline (removed.ts); a build from synthetic data has nobody to remove
const removedFile = "../data/private/removed.json";
const removed =
  !process.env.SNAPSHOT_PATH && existsSync(removedFile)
    ? JSON.parse(readFileSync(removedFile, "utf8"))
    : [];
const redirects = [
  ...(base ? [`/ ${base}/ 302`, `${base} ${base}/ 301`] : []),
  // 302, so a browser forgets it if the person is listed again
  ...removed.map((path) => `${base}${path} ${base}/ 302`),
];
if (redirects.length)
  writeFileSync("dist/_redirects", `${redirects.join("\n")}\n`);
console.log(
  `packaged dist${base || "/"} with _headers and ${redirects.length} redirects`,
);

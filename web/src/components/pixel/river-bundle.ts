// Builds the scene's own two scripts, outside Next's bundles so they can run before them: the engine (served at
// /river/<hash>.js by app/river) and the few kilobytes of boot code inlined in the hero.
import "server-only";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { buildSync } from "esbuild";
import { asset } from "@/lib/base";

const DEV = process.env.NODE_ENV !== "production";

function bundle(file: string, define: Record<string, string> = {}) {
  const out = buildSync({
    entryPoints: [
      join(process.cwd(), "src", "components", "pixel", `${file}.ts`),
    ],
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    target: "es2020",
    legalComments: "none",
    define,
  });
  return out.outputFiles[0].text;
}
function build() {
  const engine = bundle("river-entry");
  // dev keeps one name and builds on every request, so an edit shows on reload
  const file = DEV
    ? "dev.js"
    : `${createHash("sha256").update(engine).digest("hex").slice(0, 12)}.js`;
  const src = asset(`/river/${file}`);
  const inline = bundle("river-inline", {
    RIVER_SRC: JSON.stringify(src),
  }).replaceAll("</", "<\\/");
  return { engine, file, src, inline };
}
let built: ReturnType<typeof build> | null = null;
export function river() {
  if (DEV) return build();
  built ??= build();
  return built;
}

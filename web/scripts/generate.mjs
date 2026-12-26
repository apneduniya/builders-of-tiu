// Writes src/generated/: what the pages need but a Cloudflare Worker can't make or read for itself (it has no esbuild and
// no files). Runs before every build, test and typecheck.
//   river.ts    the hero scene's two scripts: the engine (served at /river/<hash>.js) and the boot code inlined in the hero
//   scoring.ts  docs/SCORING.md, which /method shows
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const web = join(fileURLToPath(import.meta.url), "..", "..");
const base = process.env.BASE_PATH ?? "";

function bundle(file, define = {}) {
  const out = buildSync({
    entryPoints: [join(web, "src", "components", "pixel", `${file}.ts`)],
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

const engine = bundle("river-entry");
const file = `${createHash("sha256").update(engine).digest("hex").slice(0, 12)}.js`;
const src = `${base}/river/${file}`;
const inline = bundle("river-inline", {
  RIVER_SRC: JSON.stringify(src),
}).replaceAll("</", "<\\/");

const dir = join(web, "src", "generated");
mkdirSync(dir, { recursive: true });
const write = (name, value) =>
  writeFileSync(
    join(dir, name),
    `// made by scripts/generate.mjs\nexport default ${JSON.stringify(value)};\n`,
  );
write("river.ts", { engine, file, src, inline });
write(
  "scoring.ts",
  readFileSync(join(web, "..", "docs", "SCORING.md"), "utf8"),
);

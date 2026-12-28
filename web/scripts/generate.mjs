// Writes src/generated/: what the pages need but a Cloudflare Worker can't make or read for itself (it has no esbuild and
// no files). Runs before every build, test and typecheck.
//   river.ts    the hero scene's boot code, inlined in the hero, and the address of its engine
//   scoring.ts  docs/SCORING.md, which /method shows
//   changelog.ts  docs/changelog/, which /changelog shows
// And public/river/<hash>.js, the engine itself: a plain file, so browsers can keep it for good (public/_headers).
// Another folder than web/ can be named to write into (generate.test.ts).
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const web = join(fileURLToPath(import.meta.url), "..", "..");
const into = process.argv[2] ?? web;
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

const engines = join(into, "public", "river");
mkdirSync(engines, { recursive: true });
writeFileSync(join(engines, file), engine);
// the live site is built in the same folder every time, so engines from before would pile up and go out with it
for (const old of readdirSync(engines))
  if (old !== file && /^[0-9a-f]{12}\.js$/.test(old))
    rmSync(join(engines, old));

const dir = join(into, "src", "generated");
mkdirSync(dir, { recursive: true });
const write = (name, value) =>
  writeFileSync(
    join(dir, name),
    `// made by scripts/generate.mjs\nexport default ${JSON.stringify(value)};\n`,
  );
write("river.ts", { src, inline });
write(
  "scoring.ts",
  readFileSync(join(web, "..", "docs", "SCORING.md"), "utf8"),
);
const entries = join(web, "..", "docs", "changelog");
write(
  "changelog.ts",
  readdirSync(entries)
    .filter((f) => f !== "README.md" && !f.startsWith("."))
    .map((file) => ({ file, text: readFileSync(join(entries, file), "utf8") })),
);

// Which of these files can change the site that a build makes? Reads names from the repo's root, one a line, and prints the
// ones that can: scripts/deploy.sh builds only for those. The rest is for the services on the server, or for tests:
//   git diff --name-only <live> <main> | bun web/scripts/site-files.ts
// Everything in web/ counts unless it is surely not part of a build. Of the pipeline, only what the site's code imports,
// and what that imports: types leave nothing behind in a build.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path/posix";

const ROOT = join(import.meta.dir, "..", "..");
const NOT_BUILT = [
  /\.test\.tsx?$/,
  /^web\/(e2e|e2e-claims|test)\//,
  /^web\/playwright[\w.]*\.config\.ts$/,
  /^web\/(README|AGENTS)\.md$/,
  // the watcher runs these (pipeline/src/watch.ts)
  /^web\/scripts\/(release|ready|ready-order)\.ts$/,
];

const scan = {
  ts: new Bun.Transpiler({ loader: "ts" }),
  tsx: new Bun.Transpiler({ loader: "tsx" }),
};

function found(from: string, path: string): string | null {
  const at = path.startsWith("@pipeline/")
    ? join(ROOT, "pipeline/src", path.slice("@pipeline/".length))
    : path.startsWith(".")
      ? join(dirname(from), path)
      : null;
  if (!at) return null;
  return (
    [at, `${at}.ts`, `${at}.tsx`, join(at, "index.ts")].find(
      (f) => /\.tsx?$/.test(f) && existsSync(f),
    ) ?? null
  );
}

/** The pipeline's files that end up in the site, from the repo's root. */
export function shared(): Set<string> {
  const files = [
    ...new Bun.Glob("{src,functions,server}/**/*.{ts,tsx}").scanSync({
      cwd: join(ROOT, "web"),
    }),
    ...new Bun.Glob("*.ts").scanSync({ cwd: join(ROOT, "web") }),
  ]
    .map((f) => `web/${f}`)
    .filter((f) => !NOT_BUILT.some((no) => no.test(f)))
    .map((f) => join(ROOT, f));
  const seen = new Set(files);
  for (const file of seen)
    for (const { path } of scan[file.endsWith("x") ? "tsx" : "ts"].scanImports(
      readFileSync(file, "utf8"),
    )) {
      const next = found(file, path);
      // the site's own files are all in the list already
      if (next) seen.add(next);
    }
  return new Set(
    [...seen]
      .map((f) => relative(ROOT, f))
      .filter((f) => f.startsWith("pipeline/")),
  );
}

export function siteFiles(changed: string[]): string[] {
  const ours = shared();
  return changed.filter(
    (f) =>
      f === "docs/SCORING.md" || // /method shows it
      (f.startsWith("web/") && !NOT_BUILT.some((no) => no.test(f))) ||
      ours.has(f),
  );
}

if (import.meta.main)
  for (const f of siteFiles((await Bun.stdin.text()).split("\n")))
    console.log(f);

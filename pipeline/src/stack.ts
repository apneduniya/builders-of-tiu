// What a repo is built with, read from its own manifests, topics and main language. Names here are the file names
// of the logos in web/public/stack (Devicon). The page shows them in this order: framework first, language last.
export type Files = { package?: (string | null | undefined)[]; python?: (string | null | undefined)[]; pubspec?: string | null; java?: (string | null | undefined)[]; composer?: string | null };

/** [logo, npm packages, hides]: a framework stands in for what it is built on (Next.js hides React). */
const NPM: [string, string[], string[]?][] = [
  ["nextjs", ["next"], ["react", "express"]],
  ["expo", ["expo"], ["react"]],
  ["nuxtjs", ["nuxt"], ["vuejs"]],
  ["astro", ["astro"], ["react", "svelte", "vuejs"]],
  ["angular", ["@angular/core"]],
  ["svelte", ["svelte"]],
  ["vuejs", ["vue"]],
  ["electron", ["electron"]],
  ["react", ["react", "react-native"]],
  ["threejs", ["three"]],
  ["nestjs", ["@nestjs/core"], ["express"]],
  ["express", ["express"]],
  ["supabase", ["@supabase/supabase-js"]],
  ["firebase", ["firebase", "firebase-admin"]],
  ["mongodb", ["mongodb", "mongoose"]],
  ["redis", ["redis", "ioredis"]],
  ["postgresql", ["pg", "postgres"]],
];
const PY: [string, string[]][] = [
  ["fastapi", ["fastapi"]],
  ["django", ["django"]],
  ["flask", ["flask"]],
  ["streamlit", ["streamlit"]],
  ["pytorch", ["torch"]],
  ["tensorflow", ["tensorflow", "keras"]],
  ["opencv", ["opencv-python", "opencv-python-headless"]],
  ["scikitlearn", ["scikit-learn", "sklearn"]],
];
const ORDER = ["nextjs", "expo", "nuxtjs", "astro", "angular", "svelte", "vuejs", "flutter", "electron", "react", "streamlit", "fastapi", "django", "flask", "nestjs", "express", "spring", "laravel", "pytorch", "tensorflow", "opencv", "scikitlearn", "threejs", "supabase", "firebase", "mongodb", "postgresql", "redis"];
/** GitHub's name for a language: the logo in web/public/stack. */
export const LANG: Record<string, string> = {
  Astro: "astro", C: "c", "C#": "csharp", "C++": "cplusplus", CSS: "css3", Dart: "dart", EJS: "nodejs", Go: "go", HTML: "html5", Java: "java",
  JavaScript: "javascript", "Jupyter Notebook": "jupyter", Kotlin: "kotlin", Lua: "lua", PHP: "php", Python: "python", R: "r", Ruby: "ruby",
  Rust: "rust", SCSS: "sass", Shell: "bash", Solidity: "solidity", Svelte: "svelte", Swift: "swift", TypeScript: "typescript", Vue: "vuejs",
};
const TOPIC: Record<string, string> = { "react-native": "react", reactjs: "react", nuxt: "nuxtjs", vue: "vuejs", angularjs: "angular", "spring-boot": "spring", torch: "pytorch", threejs: "threejs", "three-js": "threejs", "scikit-learn": "scikitlearn", nextjs: "nextjs" };

/** Up to two frameworks or services, then the main language. */
export function stackOf(files: Files, topics: string[], lang: string | null): string[] {
  const found = new Set<string>();
  const hidden = new Set<string>();
  for (const text of files.package ?? []) {
    if (!text) continue;
    let deps: string[] = [];
    try {
      const j = JSON.parse(text) as Record<string, object | undefined>;
      deps = Object.keys({ ...j.dependencies, ...j.devDependencies });
    } catch {}
    for (const [logo, names, hides] of NPM)
      if (names.some((n) => deps.includes(n))) {
        found.add(logo);
        for (const h of hides ?? []) hidden.add(h);
      }
  }
  // a package a line, or all of them on one: dependencies = ["fastapi>=0.1", "torch"]
  const listed = (t: string) => [...(t.match(/^[\s"']*([a-z0-9_-]+)/gm) ?? []), ...[...t.matchAll(/^\s*dependencies\s*=\s*\[(.*)\]/gm)].flatMap((m) => m[1]!.match(/["'][a-z0-9_-]+/g) ?? [])];
  const py = new Set((files.python ?? []).flatMap((t) => listed((t ?? "").toLowerCase())).map((l) => l.replace(/[\s"']/g, "").replace(/_/g, "-")));
  for (const [logo, names] of PY) if (names.some((n) => py.has(n))) found.add(logo);
  if (files.pubspec && /\bflutter:/.test(files.pubspec)) {
    found.add("flutter");
    hidden.add("dart");
  }
  if (files.java?.some((t) => t && /springframework/.test(t))) found.add("spring");
  if (files.composer && /"laravel\/framework"/.test(files.composer)) found.add("laravel");
  for (const t of topics) {
    const k = TOPIC[t] ?? t;
    if (ORDER.includes(k)) found.add(k);
  }
  const main = ORDER.filter((k) => found.has(k) && !hidden.has(k)).slice(0, 2);
  const l = lang ? LANG[lang] : undefined;
  return l && !main.includes(l) && !hidden.has(l) ? [...main, l] : main;
}

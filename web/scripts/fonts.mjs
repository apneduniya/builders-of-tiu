// Downloads General Sans from Fontshare into the build (ITF Free Font License: self-hosting on our own site is
// allowed; putting the files in this public repo would be redistribution, so they are git-ignored).
//   src/app/fonts/GeneralSans-{400,500,600}.woff2  the site (next/font/local)
//   src/features/og/fonts/GeneralSans-*.otf         share images (Satori reads OTF/TTF only)
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const web = ["400", "500", "600"].map(
  (w) => `src/app/fonts/GeneralSans-${w}.woff2`,
);
const og = ["Regular", "Medium", "Semibold"].map(
  (w) => `src/features/og/fonts/GeneralSans-${w}.otf`,
);
if ([...web, ...og].every((f) => existsSync(f))) process.exit(0);

const tmp = mkdtempSync(join(tmpdir(), "general-sans-"));
try {
  const res = await fetch(
    "https://api.fontshare.com/v2/fonts/download/general-sans",
  );
  if (!res.ok) throw new Error(`fontshare download failed: ${res.status}`);
  writeFileSync(join(tmp, "gs.zip"), Buffer.from(await res.arrayBuffer()));
  execFileSync("unzip", ["-q", "-o", join(tmp, "gs.zip"), "-d", tmp]);
  const root = join(tmp, "GeneralSans_Complete", "Fonts");
  mkdirSync("src/app/fonts", { recursive: true });
  mkdirSync("src/features/og/fonts", { recursive: true });
  const woff = { 400: "Regular", 500: "Medium", 600: "Semibold" };
  for (const [w, name] of Object.entries(woff))
    copyFileSync(
      join(root, "WEB", "fonts", `GeneralSans-${name}.woff2`),
      `src/app/fonts/GeneralSans-${w}.woff2`,
    );
  for (const name of ["Regular", "Medium", "Semibold"])
    copyFileSync(
      join(root, "OTF", `GeneralSans-${name}.otf`),
      `src/features/og/fonts/GeneralSans-${name}.otf`,
    );
  console.log("fonts: General Sans downloaded from Fontshare");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

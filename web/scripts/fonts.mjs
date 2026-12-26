// Downloads General Sans from Fontshare into the build (ITF Free Font License: self-hosting on our own site is
// allowed; putting the files in this public repo would be redistribution, so they are git-ignored).
//   src/app/fonts/GeneralSans-Variable.woff2       the site (next/font/local): every weight in one file, as they ship it
//   src/features/og/fonts/GeneralSans-*.otf         share images (Satori reads OTF/TTF only)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { unzipSync } from "fflate";

const web = "src/app/fonts/GeneralSans-Variable.woff2";
const og = ["Regular", "Medium", "Semibold"].map(
  (w) => `src/features/og/fonts/GeneralSans-${w}.otf`,
);
if ([web, ...og].every((f) => existsSync(f))) process.exit(0);

const res = await fetch(
  "https://api.fontshare.com/v2/fonts/download/general-sans",
);
if (!res.ok) throw new Error(`fontshare download failed: ${res.status}`);
const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
const root = "GeneralSans_Complete/Fonts/";
const font = (path) => {
  const data = files[`${root}${path}`];
  if (!data) throw new Error(`fontshare archive is missing ${path}`);
  return Buffer.from(data);
};
mkdirSync("src/app/fonts", { recursive: true });
mkdirSync("src/features/og/fonts", { recursive: true });
writeFileSync(web, font("WEB/fonts/GeneralSans-Variable.woff2"));
for (const name of ["Regular", "Medium", "Semibold"])
  writeFileSync(
    `src/features/og/fonts/GeneralSans-${name}.otf`,
    font(`OTF/GeneralSans-${name}.otf`),
  );
console.log("fonts: General Sans downloaded from Fontshare");

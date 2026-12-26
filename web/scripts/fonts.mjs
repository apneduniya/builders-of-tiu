// Downloads General Sans from Fontshare into the build (ITF Free Font License: self-hosting on our own site is
// allowed; putting the files in this public repo would be redistribution, so they are git-ignored).
//   src/app/fonts/GeneralSans-{400,500,600}.woff2  the site (next/font/local)
//   src/features/og/fonts/GeneralSans-*.otf         share images (Satori reads OTF/TTF only)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { unzipSync } from "fflate";

const fonts = new Map();
for (const [weight, name] of Object.entries({
  400: "Regular",
  500: "Medium",
  600: "Semibold",
})) {
  fonts.set(
    `WEB/fonts/GeneralSans-${name}.woff2`,
    `src/app/fonts/GeneralSans-${weight}.woff2`,
  );
  fonts.set(
    `OTF/GeneralSans-${name}.otf`,
    `src/features/og/fonts/GeneralSans-${name}.otf`,
  );
}
if ([...fonts.values()].every((file) => existsSync(file))) process.exit(0);

const res = await fetch(
  "https://api.fontshare.com/v2/fonts/download/general-sans",
);
if (!res.ok) throw new Error(`fontshare download failed: ${res.status}`);
const root = "GeneralSans_Complete/Fonts/";
const files = unzipSync(new Uint8Array(await res.arrayBuffer()), {
  filter: ({ name }) =>
    name.startsWith(root) && fonts.has(name.slice(root.length)),
});
mkdirSync("src/app/fonts", { recursive: true });
mkdirSync("src/features/og/fonts", { recursive: true });
for (const [source, target] of fonts) {
  const data = files[root + source];
  if (!data?.length) throw new Error(`Missing font: ${source}`);
  writeFileSync(target, data);
}
console.log("fonts: General Sans downloaded from Fontshare");

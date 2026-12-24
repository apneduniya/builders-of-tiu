// Prints the hero's river (components/pixel/river-sky.tsx) as the share images' backgrounds, so they are the same
// drawing as the site. Run it again only when the scene's drawing changes, with the site running:
//   node scripts/og-scene.mjs http://127.0.0.1:3000 [podium stand ghat stairs]
// Writes src/features/og/assets/river-{podium,stand,ghat,stairs}.png. The plinths' places are mirrored in features/og/card.tsx.
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [base = "http://127.0.0.1:3000", ...only] = process.argv.slice(2);
// After a new print, look at the sky left of the bridge: a bird held still with flat wings reads as a stray dash, so it was
// painted out of podium, ghat and stairs (24 Dec 2026).
// 688 tall and cut at 630, so the mist that dissolves the scene into the page is left out
const SCENE = `
  .px-sky { --hdr: 0px !important; --sky-px: 4 !important; --sky-horizon: 440px !important; --sky-ghat: 76px !important;
    --sky-fade: 52px !important; height: 688px !important; margin: 0 !important; padding: 0 !important; }
  .px-header, nextjs-portal { display: none !important; }
  .px-sky-in { position: static !important; }
  .px-sky-in, .px-sky > button { visibility: hidden !important; }
  .px-sky-text { position: absolute; left: 0; top: 0; padding: 0 !important; max-width: none !important; overflow: hidden; }
  .px-figs { right: 64px !important; gap: 12px !important; }
`;
const SHOTS = {
  podium: `.px-sky-text { width: 880px; height: 336px; }
    .px-figs { grid-template-columns: repeat(3, 168px) !important; }`,
  stand: `.px-sky { --sky-horizon: 492px !important; }
    .px-sky-text { width: 860px; height: 444px; }
    .px-figs { grid-template-columns: 200px !important; }
    .px-figs li:not([data-place="1"]) { display: none !important; }
    .px-figs li[data-place="1"] { grid-column: 1 !important; }
    .px-figs [data-place="1"] .blk { --cells: 28 !important; }`,
  // nobody's plinth: people stand on the ghat itself
  ghat: `.px-sky-text { width: 880px; height: 336px; }
    .px-figs { display: none !important; }`,
  // five plinths, rising, one per level
  stairs: `.px-sky-text { width: 880px; height: 360px; }
    .px-figs { grid-template-columns: repeat(5, 96px) !important; gap: 8px !important; }
    .px-figs li { grid-column: auto !important; }
    ${[26, 32, 38, 44, 50].map((c, i) => `.px-figs li:nth-child(${i + 1}) .blk { --cells: ${c} !important; }`).join("\n")}`,
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
});
try {
  for (const [name, css] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(name)) continue;
    // reduced motion holds the scene still, so the same drawing comes out every time
    const page = await browser.newPage({
      viewport: { width: 1200, height: 800 },
      reducedMotion: "reduce",
    });
    await page.goto(`${base}/?sky=day`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".px-sky[data-drawn]");
    if (name === "stairs")
      await page.evaluate(() => {
        const ol = document.querySelector(".px-figs");
        const li = ol.querySelector('[data-place="3"]');
        ol.replaceChildren(
          ...Array.from({ length: 5 }, () => li.cloneNode(true)),
        );
      });
    await page.addStyleTag({ content: SCENE + css });
    await page.waitForTimeout(1500); // the scene lays itself out again for the new size
    const png = await page.screenshot({
      clip: { x: 0, y: 0, width: 1200, height: 630 },
    });
    await sharp(png)
      .png({ palette: true, colours: 256, dither: 0, effort: 10 })
      .toFile(`src/features/og/assets/river-${name}.png`);
    await page.close();
  }
} finally {
  await browser.close();
}

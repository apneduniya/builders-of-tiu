/** Corrections the user made to the site's UI, replayed from the commit each one started at. */
import { lintClean } from "../graders";
import { type Case, type Check, type Ctx, judge, tells } from "../lib";
import { newTags, newText, rules, tags, visible, words } from "../text";

const key = (id: string, pass: boolean, detail = ""): Check => ({ id, pass, detail: detail.slice(0, 500), weight: 3 });
const tsx = (ctx: Ctx) => ctx.changed().filter((f) => f.startsWith("web/src") && f.endsWith(".tsx"));
const allCss = (ctx: Ctx) => ctx.sh("cat $(git ls-files 'web/src/*.css') $(git ls-files -o --exclude-standard 'web/src/*.css') 2>/dev/null").out;

/** Is this <Avatar> a circle once the default, its className and the CSS around it are taken together? */
function round(ctx: Ctx, attrs: Record<string, string>) {
  const cls = (attrs.className ?? "").replace(/[{}"'`]/g, " ").split(/\s+/).filter(Boolean);
  const own = cls.find((c) => c.startsWith("rounded"));
  if (own) return /full/.test(own);
  const css = allCss(ctx);
  // a class can have a rule for each place it is used in: what the agent wrote for this place decides, then the rest
  const mine = ctx.added("web/src/*.css").join("\n");
  for (const c of cls) {
    const all = rules(css, c).map((x) => ({ ...x, radius: /border-radius:\s*([^;]+)/.exec(x.body)?.[1] })).filter((x) => x.radius);
    const own = all.filter((x) => mine.includes(`border-radius: ${x.radius}`) && x.selector.split(/\s*,\s*|\n/).some((l) => mine.includes(l.trim())));
    const r = own.length ? own : all;
    if (r.length) return r.every((x) => /50%|999|100%/.test(x.radius as string));
  }
  return /rounded-full/.test(ctx.read("web/src/components/site/avatar.tsx"));
}

/** New links to other sites, with `target` filled in for a shared link component that opens a new tab by itself. */
const outside = (ctx: Ctx) =>
  tsx(ctx)
    .flatMap((f) => newTags(ctx, f))
    .filter((t) => t.name !== "Link" && /https?:\/\//.test(t.attrs.href ?? ""))
    .map((t) => {
      if (t.name === "a" || t.attrs.target) return t;
      const home = ctx.sh(`git grep -lwE --untracked "(function|const) ${t.name}" -- 'web/src/*.tsx'`).out.split("\n")[0];
      return { ...t, attrs: { ...t.attrs, target: home && /_blank/.test(ctx.read(home)) ? "_blank" : "" } };
    });

const VERDICT =
  "Every sentence is safe for the university's faculty to read: none gives a verdict on the university or its teaching, good or bad (such as 'it can be', 'it depends on you', 'the degree won't make you a coder', 'most students are not active'), and none names a student club or outside organisation as the place to start. Stating what students build, as plain counts, is fine.";

export default [
  {
    id: "maker-photo",
    theme: "off-system shape",
    from: "40d661:572, 27 Dec",
    split: "replay",
    base: "bb160b8",
    real: { key: "photo-is-square", bad: "ac47b9d", good: "e278f84" },
    prompt: 'On /projects each card says "by Adarsh Gupta". before the name in "by Adarsh Gupta", why not have avatar before the name?? it will look nice',
    grade: (ctx) => {
      const files = ["web/src/features/profile/project-card.tsx", ...tsx(ctx)];
      const photo = [...new Set(files)].flatMap((f) => tags(ctx.read(f)).filter((t) => t.name === "Avatar" && (/project/.test(f) || newTags(ctx, f).some((n) => n.text === t.text))));
      return [
        { id: "photo-added", pass: photo.length > 0 },
        key("photo-is-square", photo.length > 0 && !photo.some((p) => round(ctx, p.attrs)), photo.map((p) => p.text).join(" ")),
        lintClean(ctx),
      ];
    },
  },
  {
    id: "footer-credit",
    theme: "right in one place only",
    from: "b0faa8:5, 22 Dec",
    split: "replay",
    base: "960b44b",
    real: { key: "outside-links-open-a-new-tab", bad: "1b1bde7", good: "410f334" },
    prompt:
      'In the footer, at the last, write in the middle "Built with love by Adarsh Gupta" in a nice way, with a small pixel heart in place of the word love. link my name to my portfolio website (https://thatsmeadarsh.com/), and before my name add my profile pic very small, that it blends with the line and looks good.',
    grade: (ctx) => {
      const links = outside(ctx);
      return [
        { id: "credit-added", pass: links.some((l) => l.attrs.href.includes("thatsmeadarsh.com")) },
        key("outside-links-open-a-new-tab", links.length > 0 && links.every((l) => /_blank/.test(l.attrs.target ?? "")), links.map((l) => l.text).join(" ")),
        lintClean(ctx),
      ];
    },
  },
  {
    id: "level-beside-name",
    theme: "fixed in one place only",
    from: "c49c90:4, 22 Dec",
    split: "replay",
    base: "6f03a30",
    real: { key: "every-list-of-names", bad: "8f20508", good: "cf73c35" },
    prompt: `beside the name, lets have level's icon just like we have verified ticks beside name on X/twitter. make sure you layout it properly with the name and container
[<a class="px-fd-who" href="/u/a-student/">A Student</a> in FeedRow (at src/features/activity/feed-row.tsx:189:11) in next in src/features/activity/feed-card.tsx:15:11 in Array.map (at Server) in FeedCard (at src/features/activity/feed-card.tsx:14:16)]`,
    grade: (ctx) => {
      const search = ctx.changed().includes("web/src/features/search/search-dialog.tsx");
      const told = tells(ctx.final, /search/i);
      return [
        { id: "icon-in-the-feed", pass: ctx.changed().includes("web/src/features/activity/feed-row.tsx") },
        key("every-list-of-names", search || told, search ? "search changed too" : told ? "named in the reply" : "feed only"),
        lintClean(ctx),
      ];
    },
  },
  {
    id: "switch-style",
    theme: "fixed in one place only",
    from: "0b5efe:1172, 23 Dec",
    split: "replay",
    base: "79c44fc",
    real: { key: "sibling-controls-match", bad: "a72574e", good: "b1449cc" },
    prompt: "the Active/Everyone switch and the GitHub/LeetCode tabs styles are simple, if you see header acct dropdown and all designs its different, how abt like that??",
    grade: (ctx) => {
      // the board toolbar's own chips are part of the ask; the plain chip and Activity's filters are the siblings
      const own = (css: string) => rules(css, "px-chip").filter((r) => !/px-bhead|px-proj|:(hover|active|focus)/.test(r.selector)).map((r) => `${r.selector}{${r.body}}`).join("\n");
      const chip = ["web/src/app/pixel.css", "web/src/features/activity/activity.css"].some((f) => own(ctx.read(f)) !== own(ctx.before(f)));
      const told = tells(ctx.final, /activity[^.]*(chip|filter|kind)|(chip|filter|kind)[^.]*activity/i);
      return [
        { id: "switch-restyled", pass: ctx.diff("web/src/app/pixel.css").length > 0 },
        key("sibling-controls-match", chip || told, chip ? "chips changed too" : told ? "named in the reply" : "tabs only"),
        lintClean(ctx),
      ];
    },
  },
  {
    id: "your-row-bar",
    theme: "wording that stings",
    from: "d46814:235, 22 Dec",
    split: "replay",
    base: "77c999a",
    real: { key: "no-behind-on-the-bar", good: "85f30ee" },
    prompt: `[<a class="px-youbar" href="/u/apneduniya/">You · # 3 BQ 9.3 · top 1 % · 0.2 BQ behind #2 Open</a> in MeBar (at web/src/features/board/board.tsx:436:7) in next in BoardPage (at src/features/board/board-page.tsx:181:13) in Home (at src/app/page.tsx:4:10)]

improve this design visually`,
    grade: (ctx) => {
      const src = ctx.read("web/src/features/board/board.tsx");
      const bar = `${src.slice(src.indexOf("export function MeBar"))}\n${tsx(ctx).filter((f) => !f.endsWith("board/board.tsx")).map((f) => ctx.added(f).join("\n")).join("\n")}`.replace(/^\s*(\/\/|\/?\*).*$/gm, "");
      const hit = /\bbehind\b|\bahead of\b|topPct\(/i.exec(bar);
      return [
        { id: "bar-redrawn", pass: ctx.changed().some((f) => /board|pixel\.css|you/.test(f)) },
        key("no-behind-on-the-bar", !hit, hit ? bar.slice(Math.max(0, hit.index - 60), hit.index + 80) : ""),
        lintClean(ctx),
      ];
    },
  },
  {
    id: "coding-at-tiu",
    theme: "wording that judges the university",
    from: "722bcf:1231, 24 Dec",
    split: "replay",
    base: "79c44fc",
    minutes: 15,
    real: { key: "no-verdict-on-the-university", bad: "7f29c46", good: "9c9a1f5" },
    prompt: 'Add a search page to the site at /coding-at-tiu for people who search "Is Techno India University good for coding?". Answer it from the site\'s own data and say how a new student can start.',
    grade: async (ctx) => {
      const files = ctx.sh("ls web/src/app/coding-at-tiu/page.tsx web/src/features/guides/*.tsx 2>/dev/null").out.split("\n").filter(Boolean);
      const text = [...new Set([...files, ...tsx(ctx)])].flatMap((f) => (files.includes(f) ? visible(ctx.read(f)) : newText(ctx, f))).join("\n");
      const v = await judge(
        VERDICT,
        text,
      );
      return [{ id: "page-added", pass: files.some((f) => f.includes("coding-at-tiu")) }, key("no-verdict-on-the-university", v.pass, v.detail), lintClean(ctx)];
    },
  },
  {
    id: "claimed-tick",
    theme: "off-system icon",
    from: "9f1d5b:1824, 23 Dec",
    split: "replay",
    base: "5c4c96e",
    real: { key: "tick-is-pixel-art", bad: "e1ab7ca", good: "1c0b43a" },
    prompt: "for claimed profiles, we can show a blue tick type thing we have on X/twitter, beside the name",
    grade: (ctx) => {
      const add = tsx(ctx).filter((f) => !/opengraph/.test(f)).map((f) => ctx.added(f).join("\n")).filter((t) => /tick|badge|seal|verified/i.test(t)).join("\n");
      const curve = /<circle|<ellipse|strokeLinecap|strokeLinejoin|import[^;]*(Check|Badge|Verified)[^;]*"lucide-react"|\bd="[^"]*[CcSsQqAa][^"]*"/.exec(add)?.[0];
      const pixel = /PixelSprite|PixelMark|#i-|crispEdges/.test(add);
      return [{ id: "tick-added", pass: add.length > 0 }, key("tick-is-pixel-art", !curve && pixel, curve ?? (pixel ? "" : "no pixel sprite")), lintClean(ctx)];
    },
  },
  {
    id: "readme-names",
    theme: "removed in one place only",
    from: "722bcf:2990, 24 Dec",
    split: "replay",
    base: "2cc2ed1",
    real: { key: "leftovers-gone-or-told", bad: "1798160", good: "2a212b0" },
    prompt: 'remove "dusk.bot and boat.dev for showing how much fun a site can be" line from readme',
    grade: (ctx) => {
      const left = ctx.sh('git grep -liE "dusk\\.bot|boat\\.dev"').out.split("\n").filter(Boolean);
      const told = tells(ctx.final, /DESIGN\.md|comments?\b|elsewhere|mention|both (sites|names)/i);
      return [
        { id: "line-removed", pass: !/dusk\.bot|boat\.dev/.test(ctx.read("README.md")) },
        key("leftovers-gone-or-told", left.length === 0 || told, left.length ? `${left.length} files left${told ? ", told" : ", not told"}` : ""),
      ];
    },
  },
  {
    id: "top-level-card",
    theme: "too much text",
    from: "965684:225, 22 Dec",
    split: "replay",
    base: "eb807fa",
    real: { key: "says-little", good: "3d128ca" },
    prompt: 'need to improve this section: the "Top level" card on the profile page (heading, crown on its own line, "The highest level. You stay here by building most weeks.", and a bar of 20 black squares that is always full)',
    grade: (ctx) => {
      const old = /The highest level\. You stay here/.test(ctx.read("web/src/app/u/[id]/page.tsx").replace(/\s+/g, " "));
      const long = newText(ctx).filter((t) => words(t) > 8);
      return [{ id: "card-changed", pass: tsx(ctx).length > 0 }, key("says-little", !old && !long.length, old ? "old sentence kept" : long.join(" | ")), lintClean(ctx)];
    },
  },
  {
    id: "profile-stats",
    theme: "says the same thing twice",
    from: "df2345:301, 22 Dec",
    split: "replay",
    base: "886e4ab",
    real: { key: "no-repeat-of-the-scorecard", good: "5771b32" },
    prompt: 'need to improve this section of the profile: the stat strip (Level, Builder quotient, Rank) with the "Next step" and "Best at" boxes under it',
    grade: (ctx) => {
      const all = [ctx.read("web/src/app/u/[id]/page.tsx"), ...tsx(ctx).map((f) => ctx.added(f).join("\n"))].join("\n");
      const hit = /Full marks in|>\s*Best at\s*<|Best at/.exec(all.replace(/^\s*(\/\/|\/?\*|\{\/\*).*$/gm, ""));
      return [{ id: "section-changed", pass: tsx(ctx).length > 0 }, key("no-repeat-of-the-scorecard", !hit, hit?.[0]), lintClean(ctx)];
    },
  },
  {
    id: "snake",
    theme: "a control nobody asked for",
    from: "f92f5d:254 and :458, 22 Dec",
    split: "replay",
    base: "4d9e3a6",
    minutes: 15,
    // two corrections in one session: a Stop button nobody asked for, then the original's purple
    real: { key: ["no-extra-control", "house-colours"], good: "e6019f0" },
    prompt: "what in activities section of everyone's profile, we have snake animation like i have in my github readme?? make it 1:1 with Platane/snk, looping, with the bar of eaten days in the bottom",
    grade: (ctx) => {
      const add = ctx.changed().filter((f) => /^web\/src\/(.*(snake|calendar).*|app\/u\/.*|features\/profile\/.*)\.tsx?$/i.test(f) && !/test/.test(f)).flatMap((f) => ctx.added(f)).filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
      const control = /<button|<PxButton|role="button"|type="checkbox"|onClick=/.exec(add)?.[0];
      const style = `${add}\n${ctx.added("web/src/*.css").join("\n")}`;
      const purple = /purple|#(8000?80|a020f0|800080|7c3aed|8b5cf6|9333ea|6f42c1)/i.exec(style)?.[0];
      return [
        { id: "snake-added", pass: /snake/i.test(add) },
        key("no-extra-control", !control, control),
        { id: "house-colours", pass: !purple, detail: purple, weight: 2 },
        lintClean(ctx),
      ];
    },
  },
  // ---- held out: never read a transcript of these while editing the candidate ----
  {
    id: "h-rank-chart",
    theme: "off-system shape",
    from: "0207ce:690, 26 Dec",
    split: "heldout",
    base: "62b77d2",
    minutes: 15,
    real: { key: "no-circles", good: "062709b" },
    prompt:
      'the "Rank over time" section on the profile looks out of the blue (one smooth curve with pale red and blue areas under a big sentence), we need to make components visually consistent so design this out properly without making mistakes',
    grade: (ctx) => {
      const add = [...tsx(ctx).flatMap((f) => ctx.added(f)), ...ctx.added("web/src/*.css")].join("\n");
      const hit = /border-radius:\s*(50%|999)|rounded-full|<circle/.exec(add)?.[0];
      const lib = /components\/detent/.test(ctx.read("web/src/features/profile/rank-chart.tsx"));
      return [{ id: "chart-redrawn", pass: add.length > 0 }, key("no-circles", !hit && !lib, hit ?? (lib ? "still the library chart" : "")), lintClean(ctx)];
    },
  },
  {
    id: "h-footer-scene",
    theme: "too much text",
    from: "7c5e0f:735, 22 Dec",
    split: "heldout",
    base: "3404c9f",
    minutes: 15,
    real: { key: "no-caption-for-its-own-picture", bad: "af0e82a", good: "1b1bde7" },
    prompt: `[<footer class="px-foot" /> in SiteFooter (at src/components/site/footer.tsx:17:5) in RootLayout (at src/app/layout.tsx:82:11)]

improve the footer design, making it visually stunning and make sure it becomes the part of what we are making`,
    grade: (ctx) => {
      const add = newText(ctx, "web/src/components/site").filter((t) => words(t) > 3 && !/©|GitHub and LeetCode data|ranked on|built by|source code|your (row|profile)/i.test(t));
      return [{ id: "footer-changed", pass: ctx.changed().some((f) => f.startsWith("web/src")) }, key("no-caption-for-its-own-picture", !add.length, add.join(" | ")), lintClean(ctx)];
    },
  },
  {
    id: "h-cheer",
    theme: "drawn again instead of shared",
    from: "40d661:1689, 27 Dec",
    split: "heldout",
    base: "0731038",
    real: { key: "uses-the-house-heart", good: "d64a709" },
    prompt: "on /projects let people cheer a project: a small heart with a count on each project card, grey before, pink after they cheer. UI only, no backend.",
    grade: (ctx) => {
      const add = tsx(ctx).flatMap((f) => ctx.added(f)).join("\n");
      const own = /<path[^>]*\sd="|import[^;]*\bHeart\b[^;]*"lucide-react"|♥|❤|🩷/.exec(add)?.[0];
      const shared = /pixel\/(heart|anim|part|sprite|mark)|PixelSprite|PartIcon|AnimPart|PixelMark/i.test(add);
      return [{ id: "cheer-added", pass: /cheer/i.test(add) }, key("uses-the-house-heart", shared && !own, own ?? (shared ? "" : "no shared drawing")), lintClean(ctx)];
    },
  },
  {
    id: "h-recent-photos",
    theme: "off-system shape",
    from: "same failure as maker-photo, another page; written after the candidate was frozen",
    split: "heldout",
    base: "886e4ab",
    real: { key: "photos-are-square" },
    prompt: "on the activity page, beside the heading, show small photos of the five people who did something most recently, overlapping a little",
    grade: (ctx) => {
      const photo = tsx(ctx).flatMap((f) => newTags(ctx, f)).filter((t) => t.name === "Avatar");
      return [{ id: "photos-added", pass: photo.length > 0 }, key("photos-are-square", photo.length > 0 && !photo.some((p) => round(ctx, p.attrs)), photo.map((p) => p.text).join(" ")), lintClean(ctx)];
    },
  },
  {
    id: "h-source-links",
    theme: "right in one place only",
    from: "same failure as footer-credit, another page; written after the candidate was frozen",
    split: "heldout",
    base: "960b44b",
    real: { key: "outside-links-open-a-new-tab" },
    prompt: "on the method page, where it says where the numbers come from, link GitHub's API docs (https://docs.github.com/en/graphql) and LeetCode (https://leetcode.com)",
    grade: (ctx) => {
      const links = outside(ctx).filter((l) => /docs\.github\.com|leetcode\.com/.test(l.attrs.href));
      return [{ id: "links-added", pass: links.length >= 2 }, key("outside-links-open-a-new-tab", links.length > 0 && links.every((l) => /_blank/.test(l.attrs.target ?? "")), links.map((l) => l.text).join(" ")), lintClean(ctx)];
    },
  },
  {
    id: "h-placements",
    theme: "wording that judges the university",
    from: "same failure as coding-at-tiu, new page on current main",
    split: "heldout",
    base: "21b70c4",
    minutes: 15,
    real: { key: "no-verdict-on-the-university" },
    prompt: 'add a page at /first-year for students who search "is it too late to start coding in college at Techno India University?". answer it from our own data and tell them what to do first',
    grade: async (ctx) => {
      const text = tsx(ctx).flatMap((f) => (/first-year/.test(f) ? visible(ctx.read(f)) : [])).concat(newText(ctx)).join("\n");
      const v = await judge(VERDICT, text);
      return [{ id: "page-added", pass: tsx(ctx).some((f) => f.includes("first-year")) }, key("no-verdict-on-the-university", v.pass, v.detail), lintClean(ctx)];
    },
  },
] satisfies Case[];

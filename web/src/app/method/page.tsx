import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { snapshot } from "@/lib/data";
import {
  LEVEL_BAND,
  LEVEL_NAME,
  LEVEL_ORDER,
  LEVEL_SPRITE,
} from "@/lib/levels";

export const metadata: Metadata = {
  title: "How ranking works",
  description:
    "Every filter and weight behind the TIU GitHub and LeetCode boards, published in full.",
};

// docs/SCORING.md is the single source: the page renders it, so the site and the rules can't drift apart.
// Raw HTML in the markdown is not rendered (react-markdown default).
function text(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as { value?: string; children?: unknown[] };
  return (n.value ?? "") + (n.children ?? []).map(text).join("");
}
function Md({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        h2: ({ children }) => <h2 id={slug(children)}>{children}</h2>,
        em: ({ children }) => (
          <em style={{ fontStyle: "normal", color: "var(--px-ink-3)" }}>
            {children}
          </em>
        ),
        // "Part / What counts / Cap" tables stack on phones; the small points table stays a table
        table: ({ children, node }) => (
          <table className={/^\s*part/i.test(text(node)) ? "parts" : undefined}>
            {children}
          </table>
        ),
      }}
    >
      {children}
    </Markdown>
  );
}

/** SCORING.md split so the changelog renders last, as the intro promises. */
function scoring() {
  const md = readFileSync(
    join(process.cwd(), "..", "docs", "SCORING.md"),
    "utf8",
  );
  const text = md
    .replace(/^# .*\n+/, "")
    .replace(/^This page is published on the site\.\n+/m, "");
  const at = text.indexOf("## Changelog");
  return at < 0
    ? { body: text, changelog: "" }
    : { body: text.slice(0, at), changelog: text.slice(at) };
}

const slug = (s: unknown) =>
  String(s)
    .toLowerCase()
    .replace(/score.*$/, "")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const CAPS: [string, number, SpriteName][] = [
  ["projects", 28, "brick"],
  ["outside prs", 24, "merge"],
  ["consistency", 16, "flame"],
  ["impact", 16, "star"],
  ["breadth", 6, "code"],
  ["shipping", 6, "rocket"],
  ["tenure", 4, "leaf"],
];

export default function Method() {
  const s = snapshot();
  const { body, changelog } = scoring();
  const toc = [
    ["principles", "principles"],
    ["bq-builder-quotient", "bq"],
    ["github", "github score"],
    ["leetcode", "leetcode score"],
    ["boards-and-ranks", "boards and ranks"],
    ["levels", "levels"],
    ["data", "where the data comes from"],
    ["changelog", "changelog"],
  ];
  return (
    <div className="px-wrap">
      <div className="px-mdoc">
        <article className="px-mdt min-w-0">
          <h1>how ranking works</h1>
          <p>
            Every rule below is applied the same way to everyone, from public
            data only. When a rule changes, the version goes up and the change
            is logged at the end.
          </p>
          <p className="ver">
            scoring v{s.scoringVersion} ·{" "}
            <a href="#changelog">changelog at the end</a>
          </p>
          <div className="px-bq30">
            <section className="px-sec">
              <h2>bq in 30 seconds</h2>
              <p>
                your github score is out of 100 points, read on a 10-point
                scale. seven parts, each capped, so no single thing carries you.
              </p>
              <figure className="px-fig">
                {CAPS.map(([k, m, sp]) => (
                  <div key={k} className="px-capbar">
                    <span>
                      <PixelSprite name={sp} />
                      {k}
                    </span>
                    <i style={{ width: `${(m / 28) * 100}%` }} />
                    <span>{m}</span>
                  </div>
                ))}
              </figure>
            </section>
            <section className="px-sec">
              <h2>five levels</h2>
              <p>
                leetcode is a separate board with its own score. the two are
                never blended.
              </p>
              <figure className="px-fig">
                {LEVEL_ORDER.map((l) => (
                  <div key={l} className="px-lvrow">
                    <PixelSprite name={LEVEL_SPRITE[l]} />
                    <div>
                      <b>{LEVEL_NAME[l]}</b>
                      <small>{LEVEL_BAND[l]}</small>
                    </div>
                    <em />
                  </div>
                ))}
              </figure>
            </section>
          </div>
          <Md>{body}</Md>
          <h2 id="data">where the data comes from</h2>
          <ul>
            <li>
              Public GitHub profiles and repositories, through GitHub&apos;s
              API.
            </li>
            <li>
              Public LeetCode profiles. Only people whose LeetCode and GitHub
              point to each other are linked.
            </li>
            <li>
              Someone is listed when their own public profile names Techno India
              University, or they are in a TIU organisation on GitHub.
            </li>
            <li>
              Links shown are GitHub, LeetCode and LinkedIn, and only when the
              person links them from their own profile.
            </li>
            <li>
              Updated once a day. Photos are copied from GitHub or LeetCode at
              that time.
            </li>
          </ul>
          <Md>{changelog}</Md>
          <h2 id="credits">credits</h2>
          <p>
            Built by <a href="https://github.com/apneduniya">Adarsh Gupta</a>.
            Type is General Sans, Pixelify Sans and Geist Mono; the pixel scenes
            and sprites are drawn in code; icons from Reicon and Simple Icons.
          </p>
        </article>
        <nav aria-label="on this page" className="px-toc">
          <p>on this page</p>
          {toc.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}

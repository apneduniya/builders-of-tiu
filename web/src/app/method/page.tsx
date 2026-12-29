import type { Metadata } from "next";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { LevelEmblem } from "@/components/pixel/emblem";
import { PartIcon } from "@/components/pixel/part-icon";
import type { PartKey } from "@/components/pixel/parts-data";
import { Contents } from "@/components/site/contents";
import { PageDrawn } from "@/components/site/drawn";
import SCORING from "@/generated/scoring";
import { shared } from "@/lib/data";
import { LEVEL_BAND, LEVEL_NAME, LEVEL_ORDER } from "@/lib/levels";
import { REPO } from "@/lib/stars";

export const metadata: Metadata = {
  title: "How ranking works",
  description:
    "Every filter and weight behind the Techno India University GitHub and LeetCode boards, published in full.",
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
  const text = SCORING.replace(/^# .*\n+/, "").replace(
    /^This page is published on the site\.\n+/m,
    "",
  );
  const at = text.indexOf("## Changelog");
  return at < 0
    ? { body: text, changelog: "" }
    : { body: text.slice(0, at), changelog: text.slice(at) };
}

type Version = { v: string; date: string; title: string; rest: string };
/** "- v0.4 (18 Dec 2026): what changed. Why." to its parts: the first clause is the headline, the rest its notes. */
function versions(changelog: string): Version[] {
  const up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return changelog
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => {
      const m = l.match(/^- (v[\d.]+) \((.+?)\): (.+)$/);
      // a line this can't read must fail the build, not vanish from the page
      if (!m) throw new Error(`docs/SCORING.md changelog line: ${l}`);
      const [, v, date, note] = m;
      const cut = note.search(/[.:;] /);
      return cut < 0
        ? { v, date, title: up(note.replace(/\.$/, "")), rest: "" }
        : {
            v,
            date,
            title: up(note.slice(0, cut)),
            rest: up(note.slice(cut + 2)),
          };
    });
}

/** Answers restate docs/SCORING.md and the listing rules on this page; change them together. */
const FAQ: [string, string][] = [
  [
    "I commit every day. Why isn’t my score higher?",
    "Commits aren’t added up. A week with real public work counts once, however much you commit in it. Automated commits, repeats and edits of two lines or fewer don’t count towards it. Merged pull requests and projects you keep working on move the score more.",
  ],
  [
    "Do private repos count?",
    "A little. Nobody can check them, so a week with only private activity counts a quarter of a public one, and only under Consistency.",
  ],
  [
    "Why did an old project lose points?",
    "A project counts in full while you keep committing to it. After 12 months without your own commits it counts half, and after 24 a quarter. A new commit of your own on the default branch brings it back.",
  ],
  [
    "I study at TIU. Why am I not on the board?",
    "We find people by what their public GitHub profile says. Name Techno India University there in your own words, or join a TIU organisation on GitHub.",
  ],
  [
    "Are graduates ranked too?",
    "Yes, on the same board and by the same rules as everyone else.",
  ],
  [
    "What’s the quickest way up?",
    "Your profile shows every part of your score, what it earned and its cap, so you can see where there’s room.",
  ],
];

const slug = (s: unknown) =>
  String(s)
    .toLowerCase()
    .replace(/score.*$/, "")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const CAPS: [string, number, PartKey][] = [
  ["Projects", 28, "projects"],
  ["Outside PRs", 24, "outside"],
  ["Consistency", 16, "consistency"],
  ["Impact", 16, "impact"],
  ["Breadth", 6, "breadth"],
  ["Shipping", 6, "shipping"],
  ["Tenure", 4, "tenure"],
];

/** The page's sections in order, named as their headings are. */
const TOC = [
  ["in-30-seconds", "BQ in 30 seconds"],
  ["principles", "Principles"],
  ["bq-builder-quotient", "BQ (builder quotient)"],
  ["github", "GitHub score"],
  ["leetcode", "LeetCode score"],
  ["boards-and-ranks", "Boards and ranks"],
  ["levels", "Levels"],
  ["data", "Where the data comes from"],
  ["questions", "Common questions"],
  ["changelog", "Changelog"],
  ["credits", "Credits"],
] as const;

export default async function Method() {
  const { shown, drawn } = await shared("/method/");
  const { body, changelog } = scoring();
  return (
    <div className="px-wrap">
      <PageDrawn {...drawn} />
      <header className="px-mdt px-mhead">
        <h1>How ranking works</h1>
        <p>
          Every rule below is applied the same way to everyone, from public data
          only. When a rule changes, the version goes up and the change is
          logged at the end.
        </p>
        <p className="ver">
          Scoring v{shown.scoringVersion} ·{" "}
          <a href="#changelog">changelog at the end</a>
        </p>
      </header>
      <div className="px-mdoc">
        <Contents entries={TOC} />
        <article className="px-mdt min-w-0">
          <div className="px-bq30">
            <section className="px-sec" id="in-30-seconds">
              <h2>BQ in 30 seconds</h2>
              <p>
                Your GitHub score is out of 100 points, read on a 10-point
                scale. Seven parts, each capped, so no single thing carries you.
              </p>
              <figure className="px-fig">
                {CAPS.map(([k, m, sp]) => (
                  <div key={k} className="px-capbar">
                    <span>
                      <PartIcon part={sp} size={18} />
                      {k}
                    </span>
                    <i style={{ width: `${(m / 28) * 100}%` }} />
                    <span>{m}</span>
                  </div>
                ))}
              </figure>
            </section>
            <section className="px-sec">
              <h2>Five levels</h2>
              <p>
                LeetCode is a separate board with its own score. The two are
                never blended.
              </p>
              <figure className="px-fig">
                {LEVEL_ORDER.map((l) => (
                  <div key={l} className="px-lvrow">
                    <LevelEmblem level={l} />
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
          <h2 id="data">Where the data comes from</h2>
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
              Links shown are GitHub, LeetCode, LinkedIn and their own website,
              and only when the person links them from their own profile.
            </li>
            <li>
              Updated within minutes of new work on GitHub or LeetCode. Photos
              are copied from there, and checked again every week.
            </li>
          </ul>
          <h2 id="questions">Common questions</h2>
          <div className="px-faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <i aria-hidden />
                </summary>
                <div>
                  <p>{a}</p>
                </div>
              </details>
            ))}
          </div>
          <h2 id="changelog">Changelog</h2>
          {versions(changelog).map((e) => (
            <article key={e.v} className="px-ver">
              <header>
                <b>{e.v}</b>
                <time>{e.date}</time>
              </header>
              <div>
                <h3>{e.title}</h3>
                {e.rest && <p>{e.rest}</p>}
              </div>
            </article>
          ))}
          <h2 id="credits">Credits</h2>
          <p>
            Built by{" "}
            <a
              href="https://github.com/apneduniya"
              target="_blank"
              rel="noopener noreferrer"
            >
              Adarsh Gupta
            </a>
            . Type is General Sans, Bricolage Grotesque, Pixelify Sans and Geist
            Mono. Pixel icons are from Pixelarticons by Gerrit Halfmann (MIT),
            with the GitHub and LeetCode marks drawn on the same grid. The level
            emblems and the river scene are drawn for this site. The code is{" "}
            <a href={REPO} target="_blank" rel="noopener">
              open source on GitHub
            </a>
            , so you can check any rule here or suggest a better one.
          </p>
        </article>
      </div>
    </div>
  );
}

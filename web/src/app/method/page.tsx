import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { snapshot } from "@/lib/data";

export const metadata: Metadata = {
  title: "How ranking works",
  description:
    "Every filter and weight behind the TIU GitHub and LeetCode boards, published in full.",
};

// docs/SCORING.md is the single source: the page renders it, so the site and the rules can't drift apart.
// Raw HTML in the markdown is not rendered (react-markdown default).
function Md({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        h2: ({ children }) => (
          <h2
            id={slug(children)}
            className="mt-12 scroll-mt-24 text-2xl font-semibold tracking-[-0.03em] first:mt-0"
          >
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="mt-8 text-base font-semibold">{children}</h3>
        ),
        p: ({ children }) => (
          <p className="mt-3 leading-7 text-muted-foreground">{children}</p>
        ),
        ul: ({ children }) => (
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-7 text-muted-foreground marker:text-line-2">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="mt-3 list-decimal space-y-1.5 pl-9 leading-7 text-muted-foreground marker:font-mono marker:text-faint">
            {children}
          </ol>
        ),
        strong: ({ children }) => (
          <strong className="font-medium text-foreground">{children}</strong>
        ),
        em: ({ children }) => (
          <em className="not-italic text-faint">{children}</em>
        ),
        table: ({ children }) => (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm">{children}</table>
          </div>
        ),
        th: ({ children }) => (
          <th className="border-b border-border bg-muted/60 px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="border-b border-border px-4 py-3 align-top last:text-right last:font-mono last:tabular-nums [tr:last-child_&]:border-b-0">
            {children}
          </td>
        ),
        a: ({ children, href }) => (
          <a
            href={href}
            className="underline decoration-line-2 underline-offset-4 hover:decoration-foreground"
          >
            {children}
          </a>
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

export default function Method() {
  const s = snapshot();
  const { body, changelog } = scoring();
  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
      <div className="grid gap-10 pt-12 lg:grid-cols-[1fr_17rem] lg:gap-16 sm:pt-16">
        <article className="min-w-0 max-w-[72ch]">
          <h1 className="text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] font-semibold tracking-[-0.045em]">
            How ranking works
          </h1>
          <p className="mt-4 text-lg text-pretty text-muted-foreground">
            Scoring version {s.scoringVersion}. Every rule below is applied the
            same way to everyone, from public data only. When a rule changes,
            the version goes up and the change is logged at the end.
          </p>
          <div className="mt-10">
            <Md>{body}</Md>
          </div>
          <h2
            id="data"
            className="mt-12 scroll-mt-24 text-2xl font-semibold tracking-[-0.03em]"
          >
            Where the data comes from
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-7 text-muted-foreground marker:text-line-2">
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
          <h2
            id="credits"
            className="mt-12 scroll-mt-24 text-2xl font-semibold tracking-[-0.03em]"
          >
            Credits
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            Built by{" "}
            <a
              className="underline decoration-line-2 underline-offset-4 hover:decoration-foreground"
              href="https://github.com/apneduniya"
            >
              Adarsh Gupta
            </a>
            . Built with{" "}
            <a
              className="underline decoration-line-2 underline-offset-4"
              href="https://ui.shadcn.com"
            >
              shadcn/ui
            </a>
            , a stat tile after{" "}
            <a
              className="underline decoration-line-2 underline-offset-4"
              href="https://pixelui.dev"
            >
              Pixel UI
            </a>
            , the rank chart from{" "}
            <a
              className="underline decoration-line-2 underline-offset-4"
              href="https://detentui.com"
            >
              Detent
            </a>
            ; icons from{" "}
            <a
              className="underline decoration-line-2 underline-offset-4"
              href="https://reicon.dev"
            >
              Reicon
            </a>{" "}
            and Simple Icons; type is Geist.
          </p>
        </article>
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-24 text-sm">
            <p className="text-xs font-medium text-faint">On this page</p>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              {[
                ["principles", "Principles"],
                ["bq-builder-quotient", "BQ"],
                ["github", "GitHub score"],
                ["leetcode", "LeetCode score"],
                ["boards-and-ranks", "Boards and ranks"],
                ["levels", "Levels"],
                ["data", "Where the data comes from"],
                ["changelog", "Changelog"],
              ].map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="hover:text-foreground">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </div>
  );
}

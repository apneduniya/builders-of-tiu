import type { Route } from "next";
import Link from "next/link";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { amount, type Entry } from "@/lib/changelog";
import { SITE } from "@/lib/site";
import "./changelog.css";

type Node = { tagName?: string; value?: string; children?: unknown[] };
const text = (n: Node): string =>
  (n.value ?? "") + ((n.children ?? []) as Node[]).map(text).join("");
const all = (n: Node, ...tags: string[]): Node[] =>
  ((n.children ?? []) as Node[]).flatMap((c) =>
    tags.includes(c.tagName ?? "") ? [c] : all(c, ...tags),
  );

/** What a "Before | Now | Change" table says, as two bars a row on one scale of their own. */
function Bars({ rows }: { rows: string[][] }) {
  return (
    <ul className="px-cl-bars">
      {rows.map(([what, before, now, change]) => {
        const [b, n] = [amount(before!)!, amount(now!)!];
        const most = Math.max(b, n) || 1;
        return (
          <li key={what}>
            <p>
              <span>{what}</span>
              <b>{change}</b>
            </p>
            {[["Before", before, b] as const, ["Now", now, n] as const].map(
              ([when, value, size]) => (
                <div key={when} className={when === "Now" ? "now" : undefined}>
                  <span>{when}</span>
                  <span>
                    <i
                      aria-hidden
                      style={{ width: `${(size / most) * 100}%` }}
                    />
                  </span>
                  <span>{value}</span>
                </div>
              ),
            )}
          </li>
        );
      })}
    </ul>
  );
}

const parts = (Section: "h2" | "h3"): Components => ({
  h2: ({ children }) => <Section>{children}</Section>,
  a: ({ href = "", children }) =>
    href.startsWith(`${SITE}/`) ? (
      <Link href={href.slice(SITE.length) as Route}>{children}</Link>
    ) : (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
        <span className="px-sr"> (opens in a new tab)</span>
      </a>
    ),
  table: ({ node, children }) => {
    const [head = [], ...rows] = all((node ?? {}) as Node, "tr").map((r) =>
      all(r, "th", "td").map((c) => text(c).trim()),
    );
    const drawn =
      head.slice(1).join() === "Before,Now,Change" &&
      rows.every(
        (r) => amount(r[1] ?? "") != null && amount(r[2] ?? "") != null,
      );
    return drawn ? <Bars rows={rows} /> : <table>{children}</table>;
  },
});

/** One entry, on /changelog with the others or on its own page. */
export function ChangelogEntry({ e, alone }: { e: Entry; alone?: boolean }) {
  const components = parts(alone ? "h2" : "h3");
  const md = (s: string) => (
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {s}
    </Markdown>
  );
  return (
    <article className="px-cl">
      <time dateTime={e.day}>{e.date}</time>
      <div className="px-cl-body">
        {alone ? (
          <h1>{e.title}</h1>
        ) : (
          <h2 className="title">
            <Link href={e.path as Route}>{e.title}</Link>
          </h2>
        )}
        <p className="px-lede">{e.summary}</p>
        {md(e.body)}
        {e.measured && (
          <div className="px-faq">
            <details>
              <summary>
                How this was measured
                <i aria-hidden />
              </summary>
              <div>{md(e.measured)}</div>
            </details>
          </div>
        )}
      </div>
    </article>
  );
}

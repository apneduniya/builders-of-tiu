import type { Metadata } from "next";
import Link from "next/link";
import { PageDrawn } from "@/components/site/drawn";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { CONNECT } from "@/features/claim/connect";
import { aToZ } from "@/features/students/a-to-z";
import { CLAIMS } from "@/lib/claims";
import { drawnNow, people } from "@/lib/data";
import "@/features/students/students.css";

export const metadata: Metadata = {
  title: "Techno India University students, A to Z",
  description:
    "Every Techno India University (TIU) student on Builders of TIU, listed by name, with the public GitHub and LeetCode work on each profile.",
};

/** Everyone by name: the one page that links to every profile, for people browsing and for search engines. Names only:
 *  ranks and scores stay on the boards, so nobody is shown at the bottom of a list. */
export default async function Students() {
  const everyone = await people();
  const groups = aToZ(everyone);
  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <h1>TIU students, A to Z</h1>
          <p className="px-lede">
            {everyone.length} Techno India University students with public work
            on GitHub or LeetCode. Pick a name to see what they have built.
          </p>
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-az">
          <div className="min-w-0">
            <nav aria-label="Letters" className="px-az-nav">
              {groups.map((g) => (
                <a
                  key={g.id}
                  href={`#${g.id}`}
                  aria-label={g.letter === "#" ? "Other names" : undefined}
                >
                  {g.letter}
                </a>
              ))}
            </nav>
            {groups.map((g) => (
              <div key={g.id} className="px-az-group">
                <h2 id={g.id}>
                  {g.letter === "#" ? (
                    <>
                      <span aria-hidden>#</span>
                      <span className="px-sr">Other names</span>
                    </>
                  ) : (
                    g.letter
                  )}
                </h2>
                <ul>
                  {g.students.map((s) => (
                    <li key={s.id}>
                      <Link href={`/u/${s.id}`} prefetch={false}>
                        <span>{s.name}</span>
                        {s.handle && <small>{s.handle}</small>}
                        {s.claimed && <ClaimedTick still />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <aside className="px-rail" aria-label="about this list">
            <section className="px-rcard">
              <h2>Not on the list?</h2>
              <p>
                {CLAIMS ? (
                  <>
                    If you study at TIU, <a href={CONNECT}>connect GitHub</a> to
                    add yourself.
                  </>
                ) : (
                  "Put Techno India University in your GitHub bio or company. New names join with the next update."
                )}
              </p>
            </section>
            <section className="px-rcard">
              <h2>Looking for ranks?</h2>
              <p>
                See the <Link href="/">GitHub</Link> and{" "}
                <Link href="/leetcode">LeetCode</Link> boards.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}

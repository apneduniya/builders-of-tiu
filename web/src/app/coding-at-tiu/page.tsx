import type { Metadata } from "next";
import Link from "next/link";
import { PartIcon } from "@/components/pixel/part-icon";
import { JsonLd } from "@/components/site/json-ld";
import { CONNECT } from "@/features/claim/connect";
import { codingNumbers } from "@/features/guides/numbers";
import { WinsList } from "@/features/guides/wins-list";
import { CLAIMS } from "@/lib/claims";
import { people, snapshot } from "@/lib/data";
import { nf } from "@/lib/format";
import { articleLd } from "@/lib/structured-data";
import "@/features/guides/guides.css";

const TITLE = "Is Techno India University good for coding?";

export const metadata: Metadata = {
  title: TITLE,
  description:
    "An answer from public GitHub and LeetCode data: how many Techno India University (TIU) students in Kolkata are building, what they ship, and what the numbers can’t tell you.",
};

export default function CodingAtTiu() {
  const { generatedAt } = snapshot();
  const n = codingNumbers(people());
  const asOf = new Date(generatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const most = n.languages[0]?.[1] ?? 1;
  const tiles: [string, number, string][] = [
    ["consistency", n.active, "building right now"],
    ["shipping", n.shippers, "have a project live on the web"],
    ["outside", n.contributors, "got code merged into someone else’s project"],
    ["recency", n.halfYear, "were active for half the year or more"],
  ];
  return (
    <>
      <JsonLd
        data={articleLd(TITLE, "/coding-at-tiu/", "2026-12-24", generatedAt)}
      />
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <p className="px-kick">
            <i aria-hidden />
            Numbers as of {asOf}
          </p>
          <h1>{TITLE}</h1>
          <p className="px-lede">
            It can be, if you build things yourself. {n.active} Techno India
            University students are building in public right now, so you would
            have company. Most of the {n.listed} we found on GitHub are not, so
            joining alone won’t make you a coder.
          </p>
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-gd">
          <article className="px-gd-doc min-w-0">
            <section className="px-sec" aria-labelledby="build">
              <h2 id="build">What students build</h2>
              <p>
                Of {n.listed} TIU students and graduates with a public GitHub
                profile:
              </p>
              <ul className="px-gd-tiles">
                {tiles.map(([icon, value, label]) => (
                  <li key={label}>
                    <PartIcon part={icon} size={24} />
                    <b>{nf.format(value)}</b>
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
              <p>
                Together they have had {nf.format(n.prs)} pull requests merged
                into projects that aren’t theirs. “Building right now” means
                public work in at least 3 of the last 12 weeks. The names and
                the work are on the <Link href="/">GitHub board</Link>.
              </p>
            </section>
            <section className="px-sec" aria-labelledby="languages">
              <h2 id="languages">What they code in</h2>
              <p>
                Students building right now, by the main languages in their
                projects.
              </p>
              <div className="px-fig">
                {n.languages.map(([name, count]) => (
                  <div key={name} className="px-capbar">
                    <span>{name}</span>
                    <i style={{ width: `${(count / most) * 100}%` }} />
                    <span>{count}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="px-sec" aria-labelledby="cp">
              <h2 id="cp">Competitive programming</h2>
              <p>
                This looks smaller. Of {n.leetcode} students whose LeetCode we
                could match, {n.solved300} have solved 300 problems or more and{" "}
                {n.contests} have entered a rated contest. We only count people
                who link the two accounts, so the real numbers are likely
                higher. See the <Link href="/leetcode">LeetCode board</Link>.
              </p>
            </section>
            <section className="px-sec" aria-labelledby="start">
              <h2 id="start">How to get good at it here</h2>
              <ol className="px-gd-steps">
                <li>
                  <b>Put your work on GitHub from the first semester.</b> Small
                  projects count, as long as you keep going back to them.
                </li>
                <li>
                  <b>Find the people already building.</b> Read what they{" "}
                  <Link href="/activity">shipped this month</Link>, and join a
                  campus club such as{" "}
                  <a
                    href="https://gdg.community.dev/gdg-on-campus-techno-india-university-kolkata-india/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GDG on Campus TIU
                  </a>
                  .
                </li>
                <li>
                  <b>Enter a hackathon.</b> Here are the ones{" "}
                  <Link href="/hackathons">coming up in Kolkata</Link>, with who
                  can team up and when applications close.
                </li>
              </ol>
            </section>
            <section className="px-sec" aria-labelledby="limits">
              <h2 id="limits">What these numbers can’t tell you</h2>
              <ul className="px-gd-limits">
                <li>
                  Teaching, fees and placements. We have no data on them, so ask
                  current students and check the university’s own reports.
                </li>
                <li>
                  How many students code in all. We only find people whose
                  public GitHub profile names the university.
                </li>
                <li>
                  How TIU compares with other colleges. We only count TIU.
                </li>
              </ul>
            </section>
          </article>
          <aside className="px-rail" aria-label="about this page">
            <section className="px-rcard">
              <h2>Who made this</h2>
              <p>
                This site is made by a TIU student,{" "}
                <Link href="/u/apneduniya">Adarsh Gupta</Link>. The university
                doesn’t run it. The numbers come from public data and change
                daily, and <Link href="/method">every rule is published</Link>.
              </p>
            </section>
            <section className="px-rcard">
              <h2>Hackathons won</h2>
              <WinsList />
            </section>
            {CLAIMS && (
              <section className="px-rcard">
                <h2>Already at TIU?</h2>
                <p>
                  <a href={CONNECT}>Connect GitHub</a> to see where you stand.
                </p>
              </section>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}

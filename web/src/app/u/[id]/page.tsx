import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LevelPill } from "@/components/pixel/level";
import { PixelMark } from "@/components/pixel/mark";
import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { FeedRow } from "@/features/activity/feed-row";
import { BoardRow } from "@/features/board/board-row";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { ProfileActions } from "@/features/claim/profile-actions";
import { AroundMark } from "@/features/profile/around-mark";
import { CalendarSnake } from "@/features/profile/calendar-snake";
import { FieldChart } from "@/features/profile/field-chart";
import { NextStep } from "@/features/profile/next-step";
import { byPicture, ProjectCard } from "@/features/profile/project-card";
import { RankChart } from "@/features/profile/rank-chart";
import { ShareButton } from "@/features/profile/share-button";
import { shades } from "@/features/profile/snake-path";
import { YearFigures } from "@/features/profile/year-figures";
import { fastestWayUp } from "@/lib/advice";
import { CLAIMS } from "@/lib/claims";
import { people, person, rows, snapshot } from "@/lib/data";
import { personFeed } from "@/lib/feed";
import { displayName, nf, siteLabel } from "@/lib/format";
import { LEVEL_BAND, LEVEL_NAME, nextLevel, topPct } from "@/lib/levels";
import { bqGain, payoff } from "@/lib/payoff";
import type { BoardId, Part, Person } from "@/lib/types";

export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/u/[id]">): Promise<Metadata> {
  const p = person((await params).id);
  if (!p) return {};
  const ranks = [
    p.gh &&
      `BQ ${p.gh.bq.toFixed(1)} on GitHub${p.gh.rank ? ` (#${p.gh.rank})` : ""}`,
    p.lc &&
      `BQ ${p.lc.bq.toFixed(1)} on LeetCode${p.lc.rank ? ` (#${p.lc.rank})` : ""}`,
  ]
    .filter(Boolean)
    .join(", ");
  return {
    title: p.name,
    description:
      `${p.name} at Techno India University${ranks ? `: ${ranks}` : ""}. ${p.gh?.why ?? p.lc?.why ?? ""}`.trim(),
  };
}

const plain = (s: string) =>
  s
    .replace("pass the project filter", "count as projects")
    .replace("passes the project filter", "counts as a project");

/** How far the next person is: "0.1 BQ behind" the one a place up or, at #1, "0.1 BQ ahead of" the runner-up. */
function gapLine(p: Person, board: BoardId) {
  const b = p[board === "github" ? "gh" : "lc"];
  if (!b?.rank) return null;
  const first = b.rank === 1;
  const who = rows(board).find((r) => r.rank === (first ? 2 : b.rank! - 1));
  if (!who) return null;
  const pts = Math.round(Math.abs(who.score - b.score) * 10) / 10;
  const bq = Math.round(Math.abs(who.bq - b.bq) * 10) / 10;
  const side = first ? "ahead of" : "behind";
  // lead with BQ, the number people see; points only when the BQ gap rounds to nothing
  const text =
    who.score === b.score
      ? "Tied on points with"
      : bq >= 0.1
        ? `${bq} BQ ${side}`
        : `${Math.max(pts, 0.1)} points ${side}`;
  return { text, who };
}

function Parts({ parts }: { parts: Part[] }) {
  return (
    <ul className="px-prt">
      {parts.map((x) => (
        <li key={x.key}>
          <PartIcon part={x.key} size={18} />
          <b>{x.label}</b>
          <em>
            {x.points.toFixed(1)}
            <small>/{x.max}</small>
          </em>
          <span className="d">{plain(x.detail)}</span>
          {/* 20 cells, each 5% of this part's cap */}
          <span className="bar" aria-hidden>
            {Array.from({ length: 20 }, (_, i) => (
              <i
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed 20 cells
                key={i}
                className={
                  i < Math.round((Math.min(x.points, x.max) / x.max) * 20)
                    ? "on"
                    : undefined
                }
              />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A year of daily contributions in week columns, oldest first. Phones show the latest 26 weeks. */
function Calendar({ start, days }: { start: string; days: number[] }) {
  const lead = new Date(`${start}T00:00:00Z`).getUTCDay();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...days];
  const t0 = Date.parse(`${start}T00:00:00Z`);
  // keep whole weeks so the phone view (last 26 weeks = 182 cells) lines up
  const pad = (7 - (cells.length % 7)) % 7;
  const all = [...cells, ...Array(pad).fill(null)];
  const drop = Math.max(0, all.length - 371);
  const year = all.slice(drop);
  const shade = shades(year);
  const grid = (
    <div
      className="px-cal"
      role="img"
      aria-label={`github contributions over the last year: ${nf.format(days.reduce((a, b) => a + b, 0))} in total`}
    >
      {year.map((v, i) => {
        const day = i + drop - lead;
        const date =
          v == null
            ? undefined
            : new Date(t0 + day * 864e5).toISOString().slice(0, 10);
        return (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed calendar grid
            key={i}
            title={date ? `${date}: ${v}` : undefined}
            data-l={shade[i] || undefined}
            className={v == null ? "none" : undefined}
          />
        );
      })}
    </div>
  );
  return <CalendarSnake weeks={year.length / 7}>{grid}</CalendarSnake>;
}

export default async function Profile({ params }: PageProps<"/u/[id]">) {
  const p = person((await params).id);
  if (!p) notFound();
  const s = snapshot();
  const meta = [
    p.year ? `${p.year} year` : null,
    p.dept,
    "Techno India University",
  ]
    .filter(Boolean)
    .join(" · ");
  const g = p.gh;
  const recent = personFeed(p.id, 5);
  const l = p.lc;
  const N = s.board.counts.rankedGithub;
  const NL = s.board.counts.rankedLeetcode;
  const main = g ?? l;
  const mainBoard: BoardId = g ? "github" : "leetcode";
  const mainN = g ? N : NL;
  const gap = main ? gapLine(p, mainBoard) : null;
  const tip = main ? fastestWayUp(main.parts) : null;
  const field = main ? rows(mainBoard).filter((r) => r.rank) : [];
  const pay =
    main?.rank && tip
      ? payoff(
          { score: main.score, rank: main.rank },
          tip,
          field.filter((r) => r.id !== p.id).map((r) => r.score),
        )
      : null;
  const more = main && tip && !pay ? bqGain(main, tip) : null;
  const gain = pay
    ? {
        what: pay.what,
        from: `#${main!.rank}`,
        to: `#${pay.rank}`,
        note: "if nobody else moves",
      }
    : more && {
        what: more.what,
        from: main!.bq.toFixed(1),
        to: more.bq.toFixed(1),
        note: "builder quotient",
      };
  const next = main ? nextLevel(main.bq) : null;
  const lcGap = l && g ? gapLine(p, "leetcode") : null;
  const lcTip = l && g ? fastestWayUp(l.parts) : null;
  const around = main?.rank
    ? rows(mainBoard).filter(
        (r) => r.rank! >= main.rank! - 3 && r.rank! <= main.rank! + 3,
      )
    : [];
  // a rank among one year only means something once a few of them are here
  const sameYear = p.year ? field.filter((r) => r.year === p.year) : [];
  const inYear =
    main?.rank && sameYear.length >= 5
      ? sameYear.findIndex((r) => r.id === p.id) + 1
      : null;
  const showHistory = (g?.history.length ?? 0) >= 3;
  const links: [string, string, React.ReactNode, string][] = [
    ...(p.github
      ? [
          [
            `https://github.com/${p.github}`,
            p.github,
            <PixelMark key="g" name="github" size={18} />,
            "#d6f5df",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
    ...(p.leetcode
      ? [
          [
            `https://leetcode.com/u/${p.leetcode}/`,
            p.leetcode,
            <PixelMark key="l" name="leetcode" size={18} />,
            "#fff3a0",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
    ...(p.linkedin
      ? [
          [
            p.linkedin,
            "LinkedIn",
            <PixelMark key="i" name="linkedin" size={18} />,
            "#cfe3ff",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
    ...(p.website
      ? [
          [
            p.website,
            siteLabel(p.website),
            <PixelMark key="w" name="globe" size={18} loop />,
            "#e7dcff",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
  ];

  return (
    <>
      <section className="px-wrap px-phead">
        <div className="px-idrow">
          <Avatar
            id={p.id}
            name={p.name}
            has={p.avatar}
            size={112}
            priority
            fluid
            className="px-face"
          />
          <div className="px-idname min-w-0">
            <h1>
              {p.name}
              {p.claimed && (
                <span className="claimed">
                  <ClaimedTick size={32} />
                </span>
              )}
            </h1>
            <p className="px-sub">{meta}</p>
          </div>
          <div className="px-lk">
            {links.map(([href, label, icon]) => (
              <a
                key={href}
                href={href}
                className="px-m"
                rel="noopener noreferrer nofollow"
                target="_blank"
              >
                {icon}
                {label}
              </a>
            ))}
          </div>
          <div className="px-acts">
            <ProfileActions id={p.id} claimed={p.claimed} />
            <ShareButton
              title={`${p.name} on Builders of TIU`}
              text={`${p.name}${g?.rank ? ` is #${g.rank} of ${N} on GitHub` : ""} at TIU`}
            />
          </div>
        </div>
        {main && (
          <div className="px-stats">
            <div>
              <small>Level</small>
              <LevelPill level={main.level} big />
              <span className="px-meta">
                {LEVEL_BAND[main.level]} on{" "}
                {mainBoard === "github" ? "GitHub" : "LeetCode"}
              </span>
            </div>
            <div>
              <small>
                <Link href="/method#bq-builder-quotient">
                  Builder quotient (BQ)
                </Link>
              </small>
              <span className="v">
                {main.bq.toFixed(1)}
                <em>/10</em>
              </span>
              <span className="px-meta">
                {main.score.toFixed(1)} of 100 points
              </span>
            </div>
            <div>
              <small>
                Rank
                {/* a share of the board is only worth saying in its upper half */}
                {main.rank &&
                  topPct(main.rank, mainN) <= 50 &&
                  ` · top ${topPct(main.rank, mainN)}%`}
              </small>
              {main.rank ? (
                <>
                  <span className="v">
                    #{main.rank}
                    <em> of {mainN}</em>
                  </span>
                  {inYear && (
                    <span className="px-meta">
                      #{inYear} of {sameYear.length} in {p.year} year
                    </span>
                  )}
                  {gap && (
                    <span className="px-meta">
                      {gap.text}{" "}
                      <Link href={`/u/${gap.who.id}`}>{gap.who.name}</Link>
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="v sm">Resting</span>
                  <span className="px-meta">
                    {mainBoard === "github"
                      ? "Nothing new on GitHub in 12 weeks."
                      : "Nothing solved in 90 days."}{" "}
                    Back on the board the day after{" "}
                    {mainBoard === "github" ? "a new push" : "the next one"}.
                  </span>
                </>
              )}
            </div>
          </div>
        )}
        {main?.rank && (
          <div className="px-stand">
            <h2>
              Everyone on the board
              <small>Each square is a student</small>
            </h2>
            <FieldChart
              rows={field}
              board={mainBoard}
              id={p.id}
              level={main.level}
              to={pay ?? undefined}
            />
          </div>
        )}
        {tip && <NextStep tip={tip} gain={gain} />}
      </section>
      <section className="px-wrap">
        <div className="px-pgrid">
          <aside className="prail" aria-label="Around this profile">
            <div className="pstick">
              <div className="ptop">
                {around.length > 0 && (
                  <section className="px-rcard" aria-labelledby="around-title">
                    <h2 id="around-title">
                      Around {displayName(p.name).split(" ")[0]}
                    </h2>
                    <p>The people just above and below on the board.</p>
                    <ol className="px-lb compact" style={{ marginTop: 12 }}>
                      {around.map((r, i) => (
                        <BoardRow
                          key={r.id}
                          row={r}
                          board={mainBoard}
                          index={i}
                        />
                      ))}
                    </ol>
                    <AroundMark id={p.id} />
                  </section>
                )}
                {/* at the top there is no next level, and the drawing above already shows the climb */}
                {main && next && (
                  <section className="px-rcard" aria-labelledby="level-title">
                    <h2 id="level-title" className="px-wkh">
                      Next level: {LEVEL_NAME[next.level]}
                      <small>{next.gap} BQ to go</small>
                    </h2>
                    <div
                      className="px-seg20"
                      role="img"
                      aria-label={`${Math.round(((main.bq - next.from) / (next.at - next.from)) * 100)}% of the way to ${LEVEL_NAME[next.level]}`}
                    >
                      {Array.from({ length: 20 }, (_, i) => (
                        <i
                          // biome-ignore lint/suspicious/noArrayIndexKey: fixed 20 steps
                          key={i}
                          className={
                            i <
                            Math.round(
                              ((main.bq - next.from) / (next.at - next.from)) *
                                20,
                            )
                              ? "on"
                              : undefined
                          }
                        />
                      ))}
                    </div>
                    <p className="px-meta">
                      {LEVEL_NAME[main.level]} {next.from} →{" "}
                      {LEVEL_NAME[next.level]} {next.at}
                    </p>
                  </section>
                )}
              </div>
              {CLAIMS && !p.claimed && (
                <div className="pbot">
                  <section className="px-rcard" aria-labelledby="wrong-title">
                    <h2 id="wrong-title">Something wrong?</h2>
                    <p>
                      A missing link or the wrong year? If this is you, claim
                      the profile and fix your details.
                    </p>
                    <Link
                      className="px-btn"
                      style={{ marginTop: 12 }}
                      href={`/claim/${p.id}`}
                    >
                      Claim it to fix your details
                    </Link>
                  </section>
                </div>
              )}
            </div>
          </aside>
          <div className="pmain">
            {g && (
              <section className="px-sec" aria-labelledby="gh-title">
                <div className="px-sechead">
                  <h2 id="gh-title">
                    <PixelSprite name="github" size={24} /> Where the points
                    come from
                  </h2>
                  <Link href="/method#github">How this is scored</Link>
                </div>
                <p>
                  {g.score.toFixed(1)} of 100 points, which maps to BQ{" "}
                  {g.bq.toFixed(1)} on a 10-point curve. Each part is capped.
                </p>
                <Parts parts={g.parts} />
              </section>
            )}
            {l ? (
              <section className="px-sec" aria-labelledby="lc-title">
                <div className="px-sechead">
                  <h2 id="lc-title">
                    <PixelSprite name="leetcode" size={24} /> LeetCode
                    {l.rank ? ` · #${l.rank} of ${NL}` : " · resting"}
                  </h2>
                  <Link href="/leetcode">LeetCode board</Link>
                </div>
                <p className="px-lvline">
                  <LevelPill level={l.level} />
                  <span>
                    BQ <b>{l.bq.toFixed(1)}</b> · {l.score.toFixed(1)} of 100
                    points
                    {l.rank ? ` · top ${topPct(l.rank, NL)}%` : ""}
                  </span>
                </p>
                <div className="px-fig">
                  <b style={{ font: "600 24px var(--px-sans)" }}>
                    {nf.format(l.solved.total)}
                  </b>{" "}
                  <span className="px-meta">
                    solved{l.rating ? ` · rating ${nf.format(l.rating)}` : ""}
                  </span>
                  <div className="px-lcbar" aria-hidden>
                    <i
                      style={{
                        flexGrow: l.solved.easy,
                        background: "var(--lc-easy)",
                      }}
                    />
                    <i
                      style={{
                        flexGrow: l.solved.medium,
                        background: "var(--lc-medium)",
                      }}
                    />
                    <i
                      style={{
                        flexGrow: l.solved.hard,
                        background: "var(--lc-hard)",
                      }}
                    />
                  </div>
                  <span className="px-meta">
                    {l.solved.easy} easy · {l.solved.medium} medium ·{" "}
                    {l.solved.hard} hard
                  </span>
                </div>
                <Parts parts={l.parts} />
                {lcGap && lcTip && (
                  <div className="px-tip">
                    <PixelSprite name="arrowUp" size={24} />
                    <div>
                      <b>
                        {lcGap.text}{" "}
                        <Link href={`/u/${lcGap.who.id}`}>
                          {lcGap.who.name}
                        </Link>
                      </b>
                      <br />
                      Fastest way up: <b>{lcTip.part.label}</b>, up to{" "}
                      {lcTip.gain} more points.
                    </div>
                  </div>
                )}
              </section>
            ) : (
              g && (
                <section className="px-sec" aria-labelledby="nolc-title">
                  <h2 id="nolc-title">
                    <PixelSprite name="leetcode" size={24} /> No LeetCode linked
                  </h2>
                  <p>
                    {CLAIMS
                      ? "If this is you, claim your profile and link LeetCode from your settings. It shows up here within a day."
                      : "If this is you, add your LeetCode profile link to your GitHub profile README. It shows up after the next daily update."}
                  </p>
                </section>
              )
            )}
            {recent.length > 0 && (
              <section className="px-sec" aria-labelledby="recent-title">
                <div className="px-sechead">
                  <h2 id="recent-title">Recently</h2>
                  <span className="px-meta">
                    <Link href="/activity">All activity</Link>
                  </span>
                </div>
                <ul className="px-fd px-fig">
                  {recent.map((e) => (
                    <FeedRow key={e.id} e={e} self />
                  ))}
                </ul>
              </section>
            )}
            {g && (
              <section className="px-sec" aria-labelledby="activity-title">
                <div className="px-sechead">
                  <h2 id="activity-title">Activity</h2>
                  <span className="px-meta">Last 52 weeks</span>
                </div>
                <YearFigures {...g.stats} />
                <figure className="px-fig">
                  <Calendar
                    start={g.stats.calendarStart}
                    days={g.stats.calendar}
                  />
                  <p className="px-meta px-cal-l">
                    <span className="half">Calendar: latest 26 weeks</span>
                    {g.stats.languages.length > 0 && (
                      <span>Writes {g.stats.languages.join(", ")}</span>
                    )}
                  </p>
                </figure>
              </section>
            )}
            {showHistory && (
              <section className="px-sec" aria-labelledby="history-title">
                <h2 id="history-title">Rank over time</h2>
                <div className="px-fig">
                  <RankChart points={g!.history} />
                </div>
              </section>
            )}
            {g && g.repos.length > 0 && (
              <section className="px-sec" aria-labelledby="repos-title">
                <div className="px-sechead">
                  <h2 id="repos-title">Projects</h2>
                  <span className="px-meta">
                    <a
                      href={`https://github.com/${p.github}?tab=repositories`}
                      rel="noopener noreferrer nofollow"
                      target="_blank"
                    >
                      All repositories on GitHub
                    </a>
                  </span>
                </div>
                <ul className="px-projs">
                  {byPicture(p.github!, g.repos).map((r) => (
                    <ProjectCard key={r.name} owner={p.github!} repo={r} />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

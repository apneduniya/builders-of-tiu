import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LevelEmblem } from "@/components/pixel/emblem";
import { LevelPill } from "@/components/pixel/level";
import { PixelMark } from "@/components/pixel/mark";
import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { FeedRow } from "@/features/activity/feed-row";
import { BoardRow } from "@/features/board/board-row";
import { ClaimedLabel } from "@/features/claim/claimed-label";
import { ProfileActions } from "@/features/claim/profile-actions";
import { AroundMark } from "@/features/profile/around-mark";
import { RankChart } from "@/features/profile/rank-chart";
import { ShareButton } from "@/features/profile/share-button";
import { fastestWayUp } from "@/lib/advice";
import { CLAIMS } from "@/lib/claims";
import { people, person, rows, snapshot } from "@/lib/data";
import { personFeed } from "@/lib/feed";
import { displayName, nf, siteLabel } from "@/lib/format";
import { LEVEL_NAME, nextLevel, topPct } from "@/lib/levels";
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

/** The person one place up and how far: "1.4 points (0.1 bq) behind Anirban Sarkar". */
function gapLine(p: Person, board: Exclude<BoardId, "graduates">) {
  const key = board === "github" ? "gh" : "lc";
  const b = p[key];
  if (!b?.rank) return null;
  if (b.rank === 1) return { text: "#1 on the board", ahead: null, after: "" };
  const ahead = rows(board).find((r) => r.rank === b.rank! - 1);
  if (!ahead) return null;
  const pts = Math.round((ahead.score - b.score) * 10) / 10;
  const bq = Math.round((ahead.bq - b.bq) * 10) / 10;
  // lead with BQ, the number people see; points only when the BQ gap rounds to nothing
  const text =
    ahead.score === b.score
      ? "Tied on points with"
      : bq >= 0.1
        ? `${bq} BQ (${pts} points) behind`
        : `${Math.max(pts, 0.1)} points behind`;
  const after =
    ahead.score === b.score ? ", who is ahead on the tie-break." : "";
  return { text, ahead, after };
}

/** The strongest part against its own cap, only when it is at least half full (account age doesn't count:
 * nobody can move it). Several full parts are named together rather than picking one. */
function bestAt(parts: Part[]) {
  const ok = parts.filter((x) => x.key !== "tenure" && x.max > 0);
  const full = ok.filter((x) => x.points >= x.max);
  if (full.length > 1)
    return {
      label: `Full marks in ${list(full.map((x) => x.label))}`,
      key: full[0].key,
      note: `${full.length} parts at their cap`,
    };
  const b = ok.reduce<Part | null>(
    (best, x) =>
      !best ||
      x.points / x.max > best.points / best.max ||
      (x.points / x.max === best.points / best.max && x.max > best.max)
        ? x
        : best,
    null,
  );
  if (!b || b.points / b.max < 0.5) return null;
  return {
    label: b.label,
    key: b.key,
    note: `${b.points} of ${b.max}${b.points >= b.max ? ", full marks" : ""}`,
  };
}
const list = (xs: string[]) =>
  xs.length < 2
    ? xs.join("")
    : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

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
  const max = Math.max(1, ...days);
  const cells: (number | null)[] = [...Array(lead).fill(null), ...days];
  const t0 = Date.parse(`${start}T00:00:00Z`);
  // keep whole weeks so the phone view (last 26 weeks = 182 cells) lines up
  const pad = (7 - (cells.length % 7)) % 7;
  const all = [...cells, ...Array(pad).fill(null)];
  const drop = Math.max(0, all.length - 371);
  return (
    <div
      className="px-cal"
      role="img"
      aria-label={`github contributions over the last year: ${nf.format(days.reduce((a, b) => a + b, 0))} in total`}
    >
      {all.slice(drop).map((v, i) => {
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
            style={
              {
                "--a": v ? 0.25 + 0.75 * Math.min(1, (v / max) * 2) : 0,
                visibility: v == null ? "hidden" : undefined,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

export default async function Profile({ params }: PageProps<"/u/[id]">) {
  const p = person((await params).id);
  if (!p) notFound();
  const s = snapshot();
  const graduate = p.status === "graduate";
  const meta = [
    graduate ? "Graduate" : p.year ? `${p.year} year` : null,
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
  const mainBoard: Exclude<BoardId, "graduates"> = g ? "github" : "leetcode";
  const mainN = g ? N : NL;
  const gap = main && !graduate ? gapLine(p, mainBoard) : null;
  const tip = main ? fastestWayUp(main.parts) : null;
  const best = main ? bestAt(main.parts) : null;
  const next = main ? nextLevel(main.bq) : null;
  const lcGap = l && g && !graduate ? gapLine(p, "leetcode") : null;
  const lcTip = l && g ? fastestWayUp(l.parts) : null;
  const around =
    main?.rank && !graduate
      ? rows(mainBoard).filter(
          (r) => r.rank! >= main.rank! - 2 && r.rank! <= main.rank! + 2,
        )
      : [];
  const showHistory = (g?.history.length ?? 0) >= 3;
  const moversFrom = new Date(
    Date.parse(s.generatedAt) + 7 * 864e5,
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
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
            <PixelMark key="w" name="globe" size={18} />,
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
              {CLAIMS && p.claimed && (
                <span className="claimed">
                  <ClaimedLabel />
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
                {mainBoard === "github" ? "GitHub" : "LeetCode"} board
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
              <small>Rank</small>
              {graduate ? (
                <>
                  <span className="v sm">Graduate</span>
                  <span className="px-meta">Listed, never ranked</span>
                </>
              ) : main.rank ? (
                <>
                  <span className="v">
                    #{main.rank}
                    <em> of {mainN}</em>
                  </span>
                  <span className="px-meta">
                    Top {topPct(main.rank, mainN)}%
                    {!s.board.hasHistory && (
                      <span className="long">
                        {` · rank changes show from ${moversFrom}`}
                      </span>
                    )}
                  </span>
                </>
              ) : (
                <span className="v sm">Not ranked</span>
              )}
            </div>
          </div>
        )}
        {main && (
          <div className={best ? "px-facts" : "px-facts one"}>
            <div className="px-f">
              <PixelSprite name="arrowUp" size={24} />
              <div>
                <small>Next step</small>
                <b>
                  {gap?.ahead ? (
                    <>
                      {gap.text}{" "}
                      <Link href={`/u/${gap.ahead.id}`}>{gap.ahead.name}</Link>
                      {gap.after}
                    </>
                  ) : (
                    (gap?.text ?? "Keep building")
                  )}
                </b>
                {tip && (
                  <p>
                    Fastest way up: <b>{tip.label}</b>, up to {tip.gain} more
                    points. {tip.text}
                  </p>
                )}
              </div>
            </div>
            {best && (
              <div className="px-f">
                <PartIcon part={best.key} size={24} />
                <div>
                  <small>Best at</small>
                  <b>{best.label}</b>
                  <p>{best.note}</p>
                </div>
              </div>
            )}
          </div>
        )}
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
                {main && !graduate && (
                  <section className="px-rcard" aria-labelledby="level-title">
                    {next ? (
                      <>
                        <h2 id="level-title">
                          Next level: {LEVEL_NAME[next.level]}
                        </h2>
                        <p>
                          {next.gap} BQ to go. {LEVEL_NAME[next.level]} starts
                          at BQ {next.at}.
                        </p>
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
                                  ((main.bq - next.from) /
                                    (next.at - next.from)) *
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
                      </>
                    ) : (
                      <>
                        <h2 id="level-title">
                          Top level <LevelEmblem level="top" />
                        </h2>
                        <p>
                          The highest level. You stay here by building most
                          weeks.
                        </p>
                        <div className="px-seg20" aria-hidden>
                          {Array.from({ length: 20 }, (_, i) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: fixed 20 steps
                            <i key={i} className="on" />
                          ))}
                        </div>
                      </>
                    )}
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
                    {l.rank ? ` · #${l.rank} of ${NL}` : ""}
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
                        {lcGap.ahead ? (
                          <>
                            {lcGap.text}{" "}
                            <Link href={`/u/${lcGap.ahead.id}`}>
                              {lcGap.ahead.name}
                            </Link>
                            {lcGap.after}
                          </>
                        ) : (
                          lcGap.text
                        )}
                      </b>
                      <br />
                      Fastest way up: <b>{lcTip.label}</b>, up to {lcTip.gain}{" "}
                      more points.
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
                  <span className="px-meta">
                    {nf.format(g.stats.contributions)} contributions · active in{" "}
                    {g.stats.activeWeeks} of 52 weeks · longest streak{" "}
                    {g.stats.longestStreak}{" "}
                    {g.stats.longestStreak === 1 ? "day" : "days"}
                  </span>
                </div>
                <figure className="px-fig">
                  <Calendar
                    start={g.stats.calendarStart}
                    days={g.stats.calendar}
                  />
                  <p className="px-meta px-cal-l" style={{ marginTop: 10 }}>
                    <span className="full">Last 52 weeks</span>
                    <span className="half">Last 26 weeks</span>
                    {g.stats.languages.length > 0 &&
                      ` · writes ${g.stats.languages.join(", ")}`}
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
                    {g.stats.projects
                      ? `${g.stats.projects} count as projects · top ${g.repos.length}, counted first`
                      : `None count yet · showing the top ${g.repos.length}`}
                  </span>
                </div>
                <div className="px-repos">
                  {g.repos.map((r) => (
                    <a
                      key={r.name}
                      className="px-repo"
                      href={`https://github.com/${p.github}/${r.name}`}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <span
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <b>{r.name}</b>
                        <span
                          className="px-meta"
                          style={{ whiteSpace: "nowrap" }}
                        >
                          ★ {r.stars}
                        </span>
                      </span>
                      <p>{r.description ?? "No description"}</p>
                      <span className="meta">
                        {r.lang && <span>{r.lang}</span>}
                        <span
                          style={{
                            color: r.counts ? "var(--px-ink)" : undefined,
                          }}
                        >
                          {r.counts
                            ? r.homepage
                              ? "Counts · live link"
                              : "Counts toward the score"
                            : plain(r.note)}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

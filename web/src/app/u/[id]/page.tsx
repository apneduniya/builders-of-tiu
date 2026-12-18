import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Github, Globe, Linkedin } from "reicon-react";
import { LevelPill } from "@/components/pixel/level";
import { PixelScene } from "@/components/pixel/scene";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { LeetCodeIcon } from "@/components/site/brand-icons";
import { BoardRow } from "@/features/board/board-row";
import { ClaimedLabel } from "@/features/claim/claimed-label";
import { ProfileActions } from "@/features/claim/profile-actions";
import { RankChart } from "@/features/profile/rank-chart";
import { ShareButton } from "@/features/profile/share-button";
import { fastestWayUp } from "@/lib/advice";
import { CLAIMS } from "@/lib/claims";
import { people, person, rows, snapshot } from "@/lib/data";
import { nf, siteLabel } from "@/lib/format";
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

const PART_SPRITE: Record<string, SpriteName> = {
  projects: "brick",
  outside: "merge",
  consistency: "flame",
  impact: "star",
  breadth: "code",
  shipping: "rocket",
  tenure: "leaf",
  solved: "code",
  rating: "star",
  contests: "flame",
  recency: "sprout",
};
const plain = (s: string) =>
  s
    .replace("pass the project filter", "count as projects")
    .replace("passes the project filter", "counts as a project");

/** The person one place up and how far: "1.4 points (0.1 bq) behind Anirban Sarkar". */
function gapLine(p: Person, board: Exclude<BoardId, "graduates">) {
  const key = board === "github" ? "gh" : "lc";
  const b = p[key];
  if (!b?.rank) return null;
  if (b.rank === 1) return { text: "#1 on the board", ahead: null };
  const ahead = rows(board).find((r) => r.rank === b.rank! - 1);
  if (!ahead) return null;
  const pts = Math.round((ahead.score - b.score) * 10) / 10;
  const bq = Math.round((ahead.bq - b.bq) * 10) / 10;
  const text =
    pts < 0.1
      ? "level on points, just behind on the tie-break with"
      : `${pts} points${bq >= 0.1 ? ` (${bq} bq)` : ""} behind`;
  return { text, ahead };
}

/** The strongest part, scored against its own cap (account age doesn't count: nobody can move it). */
function bestAt(parts: Part[]) {
  const ok = parts.filter((x) => x.key !== "tenure" && x.max > 0);
  const b = ok.reduce<Part | null>(
    (best, x) =>
      !best ||
      x.points / x.max > best.points / best.max ||
      (x.points / x.max === best.points / best.max && x.max > best.max)
        ? x
        : best,
    null,
  );
  return b && b.points > 0 ? b : null;
}

function Parts({ parts, color }: { parts: Part[]; color: string }) {
  return (
    <ul className="px-prt">
      {parts.map((x) => (
        <li key={x.key}>
          <PixelSprite name={PART_SPRITE[x.key] ?? "star"} />
          <b>{x.label.toLowerCase()}</b>
          <em>
            {x.points.toFixed(1)}
            <small>/{x.max}</small>
          </em>
          <span className="d">{plain(x.detail)}</span>
          <span
            className="bar"
            style={
              {
                "--w": `${Math.min(100, (x.points / x.max) * 100)}%`,
                "--c": color,
              } as React.CSSProperties
            }
          />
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
    graduate ? "graduate" : p.year ? `${p.year} year` : null,
    p.dept,
    "techno india university",
  ]
    .filter(Boolean)
    .join(" · ")
    .toLowerCase();
  const g = p.gh;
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
  const moversFrom = new Date(Date.parse(s.generatedAt) + 7 * 864e5)
    .toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    })
    .toLowerCase();
  const links: [string, string, React.ReactNode, string][] = [
    ...(p.github
      ? [
          [
            `https://github.com/${p.github}`,
            p.github,
            <Github key="g" size={15} aria-hidden />,
            "#d6f5df",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
    ...(p.leetcode
      ? [
          [
            `https://leetcode.com/u/${p.leetcode}/`,
            p.leetcode,
            <LeetCodeIcon key="l" size={13} />,
            "#fff3a0",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
    ...(p.linkedin
      ? [
          [
            p.linkedin,
            "linkedin",
            <Linkedin key="i" size={15} aria-hidden />,
            "#cfe3ff",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
    ...(p.website
      ? [
          [
            p.website,
            siteLabel(p.website),
            <Globe key="w" size={15} aria-hidden />,
            "#e7dcff",
          ] as [string, string, React.ReactNode, string],
        ]
      : []),
  ];

  return (
    <>
      <section className="px-wrap">
        <div className="px-ptop">
          <PixelScene scene="hills" seed={9} height={150} />
          <div className="px-pc">
            <div className="px-idrow">
              <Avatar
                id={p.id}
                name={p.name}
                has={p.avatar}
                size={112}
                priority
                className="px-face"
              />
              <div className="min-w-0">
                <h1>
                  {p.name}
                  {CLAIMS && p.claimed && (
                    <span className="claimed">
                      <ClaimedLabel />
                    </span>
                  )}
                </h1>
                <p className="px-sub">{meta}</p>
                <div className="px-lk">
                  {links.map(([href, label, icon, tint]) => (
                    <a
                      key={href}
                      href={href}
                      className="px-m"
                      style={{ "--t": tint } as React.CSSProperties}
                      rel="noopener noreferrer nofollow"
                      target="_blank"
                    >
                      {icon}
                      {label}
                    </a>
                  ))}
                </div>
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
              <div className="px-score">
                <div className="l1">
                  <LevelPill level={main.level} big />
                  <span className="px-meta">{mainBoard} board</span>
                </div>
                <div className="l2">
                  <div>
                    <div className="v">{main.bq.toFixed(1)}</div>
                    <span className="capt">
                      <Link href="/method#bq-builder-quotient">
                        builder quotient (bq)
                      </Link>{" "}
                      · {main.score.toFixed(1)} of 100 points
                    </span>
                  </div>
                  {graduate ? (
                    <div className="rank">
                      graduate <em>· listed, never ranked</em>
                    </div>
                  ) : (
                    main.rank && (
                      <div className="rank">
                        #{main.rank} of {mainN}{" "}
                        <em>· top {topPct(main.rank, mainN)}%</em>
                      </div>
                    )
                  )}
                </div>
                {!graduate && !s.board.hasHistory && (
                  <p className="px-note">
                    {main.move.isNew ? "new on the board this week. " : ""}rank
                    change and best rank show here from {moversFrom}.
                  </p>
                )}
              </div>
            )}
            {main && (
              <div className="px-facts">
                <div className="px-f">
                  <PixelSprite name="rocket" />
                  <div>
                    <small>next step</small>
                    <b>
                      {gap?.ahead ? (
                        <>
                          {gap.text}{" "}
                          <Link href={`/u/${gap.ahead.id}`}>
                            {gap.ahead.name}
                          </Link>
                        </>
                      ) : (
                        (gap?.text ?? "keep building")
                      )}
                    </b>
                    {tip && (
                      <p>
                        fastest way up: <b>{tip.label.toLowerCase()}</b>, up to{" "}
                        {tip.gain} more points.{" "}
                        {tip.text.charAt(0).toLowerCase() + tip.text.slice(1)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="px-f">
                  <PixelSprite
                    name={best ? (PART_SPRITE[best.key] ?? "star") : "egg"}
                  />
                  <div>
                    <small>best at</small>
                    <b>
                      {best ? best.label.toLowerCase() : "just getting started"}
                    </b>
                    <p>
                      {best
                        ? `${best.points} of ${best.max}${best.points >= best.max ? ", full marks" : ""}`
                        : "every part starts at zero. projects move you fastest."}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="px-wrap">
        <div className="px-pgrid">
          <div className="ptop">
            {around.length > 0 && (
              <section className="px-rcard" aria-labelledby="around-title">
                <h2 id="around-title">around you</h2>
                <p>the people just above and below.</p>
                <ol className="px-lb compact" style={{ marginTop: 12 }}>
                  {around.map((r, i) => (
                    <BoardRow key={r.id} row={r} board={mainBoard} index={i} />
                  ))}
                </ol>
                <style>{`.px-lb.compact li[data-id="${p.id}"] .px-row{background:#fff;box-shadow:0 0 0 2px var(--px-ink)}`}</style>
              </section>
            )}
            {main && !graduate && (
              <section className="px-rcard" aria-labelledby="level-title">
                {next ? (
                  <>
                    <h2 id="level-title">
                      next level: {LEVEL_NAME[next.level]}
                    </h2>
                    <p>
                      {next.gap} bq to go. {LEVEL_NAME[next.level]} starts at bq{" "}
                      {next.at}.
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
                  </>
                ) : (
                  <>
                    <h2 id="level-title">
                      top level <PixelSprite name="crown" />
                    </h2>
                    <p>
                      the highest level. you stay here by building most weeks.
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
          <div className="pmain">
            {g && (
              <section className="px-sec" aria-labelledby="gh-title">
                <div className="px-sechead">
                  <h2 id="gh-title">
                    <Github size={18} aria-hidden /> where the points come from
                  </h2>
                  <Link href="/method#github">how this is scored</Link>
                </div>
                <p>
                  {g.score.toFixed(1)} of 100 points, read as bq{" "}
                  {g.bq.toFixed(1)}. each part is capped.
                </p>
                <Parts parts={g.parts} color="var(--px-green)" />
              </section>
            )}
            {l ? (
              <section className="px-sec" aria-labelledby="lc-title">
                <div className="px-sechead">
                  <h2 id="lc-title">
                    <LeetCodeIcon size={16} /> leetcode
                    {l.rank ? ` · #${l.rank} of ${NL}` : ""}
                  </h2>
                  <Link href="/leetcode">leetcode board</Link>
                </div>
                <p>
                  <LevelPill level={l.level} /> &nbsp;bq{" "}
                  <b>{l.bq.toFixed(1)}</b> · {l.score.toFixed(1)} of 100 points
                  {l.rank ? ` · top ${topPct(l.rank, NL)}%` : ""}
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
                <Parts parts={l.parts} color="#ffb700" />
                {lcGap && lcTip && (
                  <div className="px-tip">
                    <PixelSprite name="star" />
                    <div>
                      <b>
                        {lcGap.ahead ? (
                          <>
                            {lcGap.text}{" "}
                            <Link href={`/u/${lcGap.ahead.id}`}>
                              {lcGap.ahead.name}
                            </Link>
                          </>
                        ) : (
                          lcGap.text
                        )}
                      </b>
                      <br />
                      fastest way up: <b>{lcTip.label.toLowerCase()}</b>, up to{" "}
                      {lcTip.gain} more points.
                    </div>
                  </div>
                )}
              </section>
            ) : (
              g && (
                <section className="px-sec" aria-labelledby="nolc-title">
                  <h2 id="nolc-title">
                    <LeetCodeIcon size={16} /> no leetcode linked
                  </h2>
                  <p>
                    {CLAIMS
                      ? "if this is you, claim your profile and link leetcode from your settings. it shows up here within a day."
                      : "if this is you, add your leetcode profile link to your github profile readme. it shows up after the next daily update."}
                  </p>
                </section>
              )
            )}
            {g && (
              <section className="px-sec" aria-labelledby="activity-title">
                <div className="px-sechead">
                  <h2 id="activity-title">activity</h2>
                  <span className="px-meta">
                    {nf.format(g.stats.contributions)} contributions ·{" "}
                    {g.stats.activeWeeks}/52 weeks · longest streak{" "}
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
                    <span className="full">last 52 weeks</span>
                    <span className="half">last 26 weeks</span>
                    {g.stats.languages.length > 0 &&
                      ` · writes ${g.stats.languages.join(", ").toLowerCase()}`}
                  </p>
                </figure>
              </section>
            )}
            {showHistory && (
              <section className="px-sec" aria-labelledby="history-title">
                <h2 id="history-title">rank over time</h2>
                <div className="px-fig">
                  <RankChart points={g!.history} />
                </div>
              </section>
            )}
            {g && g.repos.length > 0 && (
              <section className="px-sec" aria-labelledby="repos-title">
                <div className="px-sechead">
                  <h2 id="repos-title">projects</h2>
                  <span className="px-meta">
                    {g.stats.projects} count as projects · top {g.repos.length},
                    counted first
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
                          ★ {r.stars} ↗
                        </span>
                      </span>
                      <p>{r.description ?? "no description"}</p>
                      <span className="meta">
                        {r.lang && <span>{r.lang.toLowerCase()}</span>}
                        <span
                          style={{
                            color: r.counts ? "var(--px-ink)" : undefined,
                          }}
                        >
                          {(r.counts
                            ? r.homepage
                              ? "counts · live link"
                              : "counts toward the score"
                            : plain(r.note)
                          ).toLowerCase()}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
          {CLAIMS && !p.claimed && (
            <div className="pbot">
              <section className="px-rcard" aria-labelledby="wrong-title">
                <h2 id="wrong-title">something wrong?</h2>
                <p>
                  a missing link or the wrong year? if this is you, claim the
                  profile and fix your details.
                </p>
                <Link
                  className="px-btn"
                  style={{ marginTop: 12 }}
                  href={`/claim/${p.id}`}
                >
                  claim it to fix your details
                </Link>
              </section>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

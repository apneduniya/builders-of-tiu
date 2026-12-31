import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LevelPill } from "@/components/pixel/level";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { PixelMark } from "@/components/pixel/mark";
import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { PageDrawn } from "@/components/site/drawn";
import { InlineScript } from "@/components/site/inline-script";
import { JsonLd } from "@/components/site/json-ld";
import { PersonTimeline } from "@/features/activity/person-timeline";
import { BoardRow } from "@/features/board/board-row";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { ProfileActions } from "@/features/claim/profile-actions";
import { AroundMark } from "@/features/profile/around-mark";
import { CalendarSnake } from "@/features/profile/calendar-snake";
import { FieldChart } from "@/features/profile/field-chart";
import { Glance } from "@/features/profile/glance";
import { NextStep } from "@/features/profile/next-step";
import { OwnerOnly } from "@/features/profile/owner-only";
import { ProfilePhoto } from "@/features/profile/profile-photo";
import { byPicture, ProjectCard } from "@/features/profile/project-card";
import { RankChart } from "@/features/profile/rank-chart";
import { CopyLine, ReadmeBadge } from "@/features/profile/readme-badge";
import { ShareButton } from "@/features/profile/share-button";
import { shades } from "@/features/profile/snake-path";
import { SummaryLine } from "@/features/profile/summary-line";
import { VIEW_SCRIPT } from "@/features/profile/view";
import { ViewSwitch } from "@/features/profile/view-switch";
import { badgeLine, badgeSnippet } from "@/lib/badge";
import { CLAIMS } from "@/lib/claims";
import { profile, wasRemoved } from "@/lib/data";
import { displayName, nf, siteLabel } from "@/lib/format";
import { inSearch } from "@/lib/in-search";
import { LEVEL_NAME, nextLevel, topPct } from "@/lib/levels";
import { SITE } from "@/lib/site";
import { profileLd } from "@/lib/structured-data";
import { inText, summary } from "@/lib/summary";
import type { BoardId, Part, Person } from "@/lib/types";

// drawn when someone first asks for it, then kept until its data changes (ADR 0015)
export const generateStaticParams = () => [];

export async function generateMetadata({
  params,
}: PageProps<"/u/[id]">): Promise<Metadata> {
  const p = (await profile((await params).id))?.p;
  if (!p) return {};
  const ranks = [
    p.gh?.rank && `#${p.gh.rank} on GitHub`,
    p.lc?.rank && `#${p.lc.rank} on LeetCode`,
  ].filter(Boolean);
  const who = [
    p.year && `${p.year} year`,
    p.dept,
    !p.elsewhere && "Techno India University",
  ].filter(Boolean);
  return {
    title: p.elsewhere ? p.name : `${p.name}, Techno India University`,
    robots: inSearch(p) ? undefined : { index: false },
    description: [
      inText(summary(p)) || `${p.name} on Builders of TIU.`,
      who.length > 0 && `${who.join(", ")}.`,
      ranks.length > 0 && `Ranked ${ranks.join(" and ")}.`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/** The README badge, offered to whoever this page may be about: the owner once it is claimed, anyone until then. */
function BadgeSection({ p }: { p: Person }) {
  const line = badgeLine(p);
  const badge = (
    <section className="px-sec" aria-labelledby="badge-title">
      <h2 id="badge-title">
        {p.claimed ? "Your GitHub badge" : "Is this you? Show it on GitHub"}
      </h2>
      <p>Paste this into your GitHub profile README. It updates itself.</p>
      <ReadmeBadge
        page={`/u/${p.id}`}
        line={line}
        snippet={badgeSnippet(SITE, p.id, line, p.elsewhere)}
      />
      {p.claimed && (
        <>
          <p className="px-bdg-also">
            On LinkedIn, add your profile’s link as the website in your contact
            info, so people who look you up find your work.
          </p>
          <div className="px-bdg">
            <CopyLine text={`${SITE}/u/${p.id}/`} what="link" />
          </div>
        </>
      )}
    </section>
  );
  return p.claimed ? <OwnerOnly id={p.id}>{badge}</OwnerOnly> : badge;
}

const plain = (s: string) =>
  s
    .replace("pass the project filter", "count as projects")
    .replace("passes the project filter", "counts as a project");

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

function calWeeks(start: string, days: number[]) {
  const lead = new Date(`${start}T00:00:00Z`).getUTCDay();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...days];
  // keep whole weeks so the phone view (last 26 weeks = 182 cells) lines up
  const pad = (7 - (cells.length % 7)) % 7;
  const all = [...cells, ...Array(pad).fill(null)];
  const drop = Math.max(0, all.length - 371);
  return { lead, drop, year: all.slice(drop) };
}

/** What the calendar shows, added up: the whole year, and the part phones show (they hide the first 182 squares). */
function calTotals(start: string, days: number[]) {
  const { year } = calWeeks(start, days);
  const sum = (xs: (number | null)[]) =>
    xs.reduce<number>((a, b) => a + (b ?? 0), 0);
  return { year: sum(year), half: sum(year.slice(182)) };
}

/** "1,284 contributions in the last year": the number carries the line, the words say what it counts. */
function ContribCount({ start, days }: { start: string; days: number[] }) {
  const t = calTotals(start, days);
  const say = (n: number, span: string) => (
    <>
      <b>{nf.format(n)}</b> {n === 1 ? "contribution" : "contributions"} in the
      last {span}
    </>
  );
  return (
    <span className="px-meta px-cal-total">
      <span className="px-cal-year">{say(t.year, "year")}</span>
      <span className="px-cal-half">{say(t.half, "6 months")}</span>
    </span>
  );
}

/** A year of daily contributions in week columns, oldest first. Phones show the latest 26 weeks. */
function Calendar({ start, days }: { start: string; days: number[] }) {
  const { lead, drop, year } = calWeeks(start, days);
  const t0 = Date.parse(`${start}T00:00:00Z`);
  const shade = shades(year);
  const grid = (
    <div
      className="px-cal"
      role="img"
      aria-label={`github contributions over the last year: ${nf.format(calTotals(start, days).year)} in total`}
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
  const { id } = await params;
  const it = await profile(id);
  if (!it) {
    if (await wasRemoved(`/u/${id}/`)) redirect("/");
    notFound();
  }
  const { p, of, gap, tip, pay, more, field, around, inYear, lcGap, lcTip } =
    it;
  const { race, recent } = it;
  const meta = [
    p.year ? `${p.year} year` : null,
    p.dept,
    p.elsewhere ? null : "Techno India University",
  ]
    .filter(Boolean)
    .join(" · ");
  const g = p.gh;
  const pageOf = (name: string) =>
    Object.values(it.pages).find((x) => x.full === `${p.github}/${name}`)?.page;
  const line = summary(p);
  const joined =
    p.gh?.parts
      .find((x) => x.key === "tenure")
      ?.detail.match(/^account (.+) old$/)?.[1] ?? null;
  const l = p.lc;
  const main = g ?? l;
  const mainBoard: BoardId = it.board ?? "github";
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
      <PageDrawn {...it.drawn} />
      <JsonLd data={profileLd(p, it.at)} />
      <InlineScript code={VIEW_SCRIPT} />
      {/* without scripts there is no switch to press, so show everything */}
      <noscript>
        <style>{".px-full{display:block!important}"}</style>
      </noscript>
      <section className="px-wrap px-phead">
        <div className="px-idrow">
          {p.avatar ? (
            <ProfilePhoto id={p.id} name={p.name}>
              <Avatar id={p.id} name={p.name} has size={112} priority fluid />
            </ProfilePhoto>
          ) : (
            <Avatar
              id={p.id}
              name={p.name}
              has={false}
              size={112}
              fluid
              className="px-face"
            />
          )}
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
              text={`${p.name}${g?.rank ? ` is #${g.rank} of ${of.github} on GitHub` : ""}${p.elsewhere ? " on Builders of TIU" : " at TIU"}`}
            />
          </div>
        </div>
        {main && <Glance p={p} of={of[mainBoard]} board={mainBoard} />}
        <div className="px-did">
          {line.length > 0 && <SummaryLine bits={line} />}
          <ViewSwitch />
        </div>
        {tip && (
          <OwnerOnly id={p.id}>
            <p className="px-mine">
              <PartIcon part={tip.part.key} size={18} />
              <span>
                Your next step: <b>{tip.step}</b>
                {gain && ` (${gain.from} → ${gain.to})`}
              </span>
            </p>
          </OwnerOnly>
        )}
      </section>
      <div className="px-wrap px-simple">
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
                  <LinkArrow out />
                </a>
              </span>
            </div>
            <ul className="px-projs">
              {/* the owner's own order stands */}
              {(g.pinned ? g.repos : byPicture(g.repos, it.projects)).map(
                (r) => (
                  <ProjectCard
                    key={r.name}
                    id={p.id}
                    owner={p.github!}
                    repo={r}
                    project={it.projects[r.name] ?? null}
                    page={pageOf(r.name)}
                  />
                ),
              )}
            </ul>
          </section>
        )}
        {g?.stats.calendar.some(Boolean) && (
          <section className="px-sec" aria-labelledby="activity-title">
            <div className="px-sechead">
              <h2 id="activity-title">Activity</h2>
              <ContribCount
                start={g.stats.calendarStart}
                days={g.stats.calendar}
              />
            </div>
            <figure className="px-fig">
              <Calendar start={g.stats.calendarStart} days={g.stats.calendar} />
            </figure>
          </section>
        )}
        {recent.length > 0 && (
          <section className="px-sec" aria-labelledby="recent-title">
            <div className="px-sechead">
              <h2 id="recent-title">Recently</h2>
              <span className="px-meta">
                <Link href="/activity">
                  All activity
                  <LinkArrow />
                </Link>
              </span>
            </div>
            <PersonTimeline events={recent} joined={joined} />
          </section>
        )}
        {main && <BadgeSection p={p} />}
      </div>
      <section className="px-wrap px-full" aria-label="All stats">
        {main && field && (
          <div className="px-stand">
            <h2>
              Everyone on the board
              <small>Each square is a student</small>
            </h2>
            <FieldChart
              field={field.squares}
              of={field.of}
              board={mainBoard}
              person={{ ...p, bq: main.bq }}
              level={main.level}
              to={pay ?? undefined}
            />
          </div>
        )}
        {tip && <NextStep tip={tip} gain={gain} />}
        <div className="px-pgrid">
          <aside className="prail" aria-label="Around this profile">
            <div className="pstick">
              <div className="ptop">
                {around.length > 0 && (
                  <section className="px-rcard" aria-labelledby="around-title">
                    <h2 id="around-title">
                      Around {displayName(p.name).split(" ")[0]}
                    </h2>
                    <p>
                      {gap ? (
                        <>
                          {gap.text}{" "}
                          <Link href={`/u/${gap.who.id}`}>{gap.who.name}</Link>
                          {inYear &&
                            `, and #${inYear.place} of ${inYear.of} in ${p.year} year`}
                          .
                        </>
                      ) : (
                        "The people just above and below on the board."
                      )}
                    </p>
                    <ol className="px-lb compact" style={{ marginTop: 12 }}>
                      {around.map((r, i) => (
                        <BoardRow
                          key={r.id}
                          row={r}
                          board={mainBoard}
                          index={i}
                          compact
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
                    {l.rank ? ` · #${l.rank} of ${of.leetcode}` : " · resting"}
                  </h2>
                  <Link href="/leetcode">
                    LeetCode board
                    <LinkArrow />
                  </Link>
                </div>
                <p className="px-lvline">
                  <LevelPill level={l.level} />
                  <span>
                    BQ <b>{l.bq.toFixed(1)}</b> · {l.score.toFixed(1)} of 100
                    points
                    {l.rank ? ` · top ${topPct(l.rank, of.leetcode)}%` : ""}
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
                <OwnerOnly id={p.id}>
                  <section className="px-sec" aria-labelledby="nolc-title">
                    <h2 id="nolc-title">
                      <PixelSprite name="leetcode" size={24} /> No LeetCode
                      linked
                    </h2>
                    <p>
                      {CLAIMS
                        ? "Link LeetCode from your settings. It shows up here in a minute or two."
                        : "Add your LeetCode profile link to your GitHub profile README. It shows up after the next update."}
                    </p>
                  </section>
                </OwnerOnly>
              )
            )}
            {race && (
              <section className="px-sec" aria-labelledby="history-title">
                <RankChart race={race} />
              </section>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

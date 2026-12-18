import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Github, Globe, Linkedin, Star } from "reicon-react";
import { Avatar } from "@/components/site/avatar";
import { LeetCodeIcon } from "@/components/site/brand-icons";
import { DifficultyBar } from "@/features/board/activity";
import { Movement } from "@/features/board/movement";
import { ClaimedLabel } from "@/features/claim/claimed-label";
import { ProfileActions } from "@/features/claim/profile-actions";
import { ContributionCalendar } from "@/features/profile/contribution-calendar";
import { RankChart } from "@/features/profile/rank-chart";
import { ScorePanel } from "@/features/profile/score-panel";
import { ScrollEnd } from "@/features/profile/scroll-end";
import { ShareButton } from "@/features/profile/share-button";
import { CLAIMS } from "@/lib/claims";
import { people, person, rows, snapshot } from "@/lib/data";
import { gapText, nf, siteLabel } from "@/lib/format";
import type { BoardId, Person } from "@/lib/types";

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

function nextPlace(p: Person, board: Exclude<BoardId, "graduates">) {
  const key = board === "github" ? "gh" : "lc";
  const rank = p[key]?.rank;
  if (!rank || rank === 1) return null;
  const ahead = rows(board).find((r) => r.rank === rank - 1);
  return ahead
    ? {
        name: ahead.name,
        id: ahead.id,
        rank: ahead.rank!,
        gap: gapText(ahead.bq, p[key]!.bq, ahead.score, p[key]!.score),
      }
    : null;
}

function RankTile({
  label,
  icon,
  rank,
  of,
  move,
  next,
}: {
  label: string;
  icon: React.ReactNode;
  rank: number | null;
  of: number;
  move: Person["gh"] extends infer B
    ? B extends { move: infer M }
      ? M
      : never
    : never;
  next: ReturnType<typeof nextPlace>;
}) {
  return (
    <div className="px-5 py-4 sm:px-6">
      <p className="flex items-center gap-1.5 text-xs text-faint">
        {icon}
        {label}
      </p>
      <p className="mt-1.5 flex items-baseline gap-2">
        <span
          className={`font-mono text-3xl tracking-[-0.03em] tabular-nums ${rank === 1 ? "text-brand" : ""}`}
        >
          {rank ? `#${rank}` : "–"}
        </span>
        <span className="text-sm text-faint">of {of}</span>
        <Movement move={move} range="d7" />
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {next ? (
          <>
            <span className="font-mono tabular-nums">{next.gap}</span> behind{" "}
            <Link
              href={`/u/${next.id}`}
              className="underline decoration-line-2 underline-offset-4 hover:text-foreground"
            >
              {next.name}
            </Link>
          </>
        ) : rank === 1 ? (
          "Top of the board"
        ) : (
          "\u00a0"
        )}
      </p>
    </div>
  );
}

export default async function Profile({ params }: PageProps<"/u/[id]">) {
  const p = person((await params).id);
  if (!p) notFound();
  const s = snapshot();
  const meta = [
    p.status === "graduate" ? "Graduate" : p.year ? `${p.year} year` : null,
    p.dept,
    "Techno India University",
  ]
    .filter(Boolean)
    .join(" · ");
  const graduate = p.status === "graduate";
  // the rank chart appears once there are a few weeks of history; until then the projects take the full width
  const showHistory = (p.gh?.history.length ?? 0) >= 3;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="flex items-center gap-5">
            <Avatar
              id={p.id}
              name={p.name}
              has={p.avatar}
              size={112}
              priority
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h1 className="text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">
                  {p.name}
                </h1>
                {CLAIMS && p.claimed && <ClaimedLabel />}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{meta}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {p.github && (
                  <a
                    href={`https://github.com/${p.github}`}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <Github size={16} aria-hidden />
                    {p.github}
                  </a>
                )}
                {p.leetcode && (
                  <a
                    href={`https://leetcode.com/u/${p.leetcode}/`}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <LeetCodeIcon size={14} />
                    {p.leetcode}
                  </a>
                )}
                {p.linkedin && (
                  <a
                    href={p.linkedin}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <Linkedin size={16} aria-hidden />
                    LinkedIn
                  </a>
                )}
                {p.website && (
                  <a
                    href={p.website}
                    rel="noopener noreferrer nofollow"
                    target="_blank"
                    className="flex min-w-0 items-center gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <Globe size={16} aria-hidden />
                    <span className="truncate">{siteLabel(p.website)}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <ProfileActions id={p.id} claimed={p.claimed} />
            <ShareButton
              title={`${p.name} on Builders of TIU`}
              text={`${p.name}${p.gh?.rank ? ` is #${p.gh.rank} on GitHub` : ""} at TIU`}
            />
          </div>
        </div>
        {!graduate && (
          <div
            className={`grid border-t border-border ${p.gh && p.lc ? "sm:grid-cols-2 sm:divide-x sm:divide-border" : ""}`}
          >
            {p.gh && (
              <RankTile
                label="GitHub rank"
                icon={<Github size={13} aria-hidden />}
                rank={p.gh.rank}
                of={s.board.counts.rankedGithub}
                move={p.gh.move}
                next={nextPlace(p, "github")}
              />
            )}
            {p.lc && (
              <RankTile
                label="LeetCode rank"
                icon={<LeetCodeIcon size={12} />}
                rank={p.lc.rank}
                of={s.board.counts.rankedLeetcode}
                move={p.lc.move}
                next={nextPlace(p, "leetcode")}
              />
            )}
          </div>
        )}
        {graduate && (
          <p className="border-t border-border px-5 py-4 text-sm text-muted-foreground sm:px-8">
            Graduates are listed with their scores and are not ranked against
            students.
          </p>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {p.gh && (
          <ScorePanel
            method="github"
            title="GitHub"
            icon={<Github size={18} aria-hidden />}
            score={p.gh.score}
            bq={p.gh.bq}
            level={p.gh.level}
            parts={p.gh.parts}
            flags={p.gh.flags}
          />
        )}
        {p.lc ? (
          <ScorePanel
            method="leetcode"
            title="LeetCode"
            icon={<LeetCodeIcon size={16} />}
            score={p.lc.score}
            bq={p.lc.bq}
            level={p.lc.level}
            parts={p.lc.parts}
            flags={p.lc.flags}
          >
            <div className="mt-5 border-t border-border pt-5">
              <p className="mb-2 flex items-baseline justify-between text-xs text-muted-foreground">
                <span>Easy · Medium · Hard</span>
                <span>
                  <span className="font-mono text-sm text-foreground tabular-nums">
                    {nf.format(p.lc.solved.total)}
                  </span>{" "}
                  solved
                  {p.lc.rating ? (
                    <>
                      {" · rating "}
                      <span className="font-mono text-sm text-foreground tabular-nums">
                        {nf.format(p.lc.rating)}
                      </span>
                    </>
                  ) : null}
                </span>
              </p>
              <DifficultyBar
                easy={p.lc.solved.easy}
                medium={p.lc.solved.medium}
                hard={p.lc.solved.hard}
              />
            </div>
          </ScorePanel>
        ) : (
          p.gh && (
            <section className="rounded-2xl border border-dashed border-line-2 p-6 text-sm text-muted-foreground">
              <h2 className="flex items-center gap-2 font-semibold text-foreground">
                <LeetCodeIcon size={16} /> No LeetCode linked
              </h2>
              <p className="mt-2 max-w-[48ch]">
                {CLAIMS
                  ? "If this is you, claim your profile and link LeetCode from your settings. It shows up here within a day."
                  : "If this is you, add your LeetCode profile link to your GitHub profile README. It shows up here after the next daily update."}
              </p>
            </section>
          )
        )}
      </div>

      {p.gh && (
        <section
          className="mt-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
          aria-labelledby="activity-title"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2
              id="activity-title"
              className="font-semibold tracking-[-0.02em]"
            >
              Activity
            </h2>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
              <div className="flex gap-1.5">
                <dd className="font-mono text-foreground tabular-nums">
                  {nf.format(p.gh.stats.contributions)}
                </dd>
                <dt>contributions this year</dt>
              </div>
              <div className="flex gap-1.5">
                <dd className="font-mono text-foreground tabular-nums">
                  {p.gh.stats.activeWeeks}
                </dd>
                <dt>of 52 weeks active</dt>
              </div>
              <div className="flex gap-1.5">
                <dt>Longest streak</dt>
                <dd className="font-mono text-foreground tabular-nums">
                  {p.gh.stats.longestStreak}{" "}
                  {p.gh.stats.longestStreak === 1 ? "day" : "days"}
                </dd>
              </div>
            </dl>
          </div>
          <div className="mt-5">
            {/* phones: the full year at a readable size, scrolled to the latest weeks */}
            <ScrollEnd className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:overflow-visible sm:px-0">
              <div className="min-w-[860px] sm:min-w-0">
                <ContributionCalendar
                  start={p.gh.stats.calendarStart}
                  days={p.gh.stats.calendar}
                />
              </div>
            </ScrollEnd>
          </div>
          {p.gh.stats.languages.length > 0 && (
            <p className="mt-3 text-xs text-faint">
              Writes {p.gh.stats.languages.join(", ")}
            </p>
          )}
        </section>
      )}

      <div
        className={`mt-4 grid items-start gap-4 ${showHistory ? "lg:grid-cols-[1.6fr_1fr]" : ""}`}
      >
        {p.gh && p.gh.repos.length > 0 && (
          <section
            className="rounded-2xl border border-border bg-card p-5 sm:p-6"
            aria-labelledby="repos-title"
          >
            <h2 id="repos-title" className="font-semibold tracking-[-0.02em]">
              Projects
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {p.gh.stats.projects}{" "}
              {p.gh.stats.projects === 1 ? "repo passes" : "repos pass"} the
              project filter. Showing the top {p.gh.repos.length}, counted ones
              first.
            </p>
            <ul className="-mx-5 mt-4 grid divide-y divide-border border-t border-border sm:-mx-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {p.gh.repos.map((r) => (
                <li
                  key={r.name}
                  className="relative flex flex-col gap-2 px-5 pt-4 transition-colors hover:bg-muted/50 sm:px-6"
                >
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={`https://github.com/${p.github}/${r.name}`}
                      rel="noopener noreferrer"
                      target="_blank"
                      className="truncate text-sm font-medium after:absolute after:inset-0 after:content-['']"
                    >
                      {r.name}
                    </a>
                    <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums">
                      <Star size={12} aria-label="stars" />
                      {r.stars}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {r.description ?? "No description"}
                  </p>
                  <div className="mt-auto flex flex-col gap-0.5 pt-1 pb-1 text-[11px] text-muted-foreground">
                    {r.lang && <span>{r.lang}</span>}
                    <span
                      className={r.counts ? "font-medium text-foreground" : ""}
                    >
                      {r.counts
                        ? r.homepage
                          ? "Counts · live link"
                          : "Counts toward the score"
                        : r.note.replace("Not counted: ", "Not counted: ")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {showHistory && (
          <section
            className="rounded-2xl border border-border bg-card p-5 sm:p-6"
            aria-labelledby="history-title"
          >
            <h2 id="history-title" className="font-semibold tracking-[-0.02em]">
              Rank over time
            </h2>
            <div className="mt-4">
              <RankChart points={p.gh!.history} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

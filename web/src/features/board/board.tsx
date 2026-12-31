"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  parseAsArrayOf,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";
import {
  type ComponentProps,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";
import { LevelEmblem } from "@/components/pixel/emblem";
import { PixelSprite } from "@/components/pixel/sprite";
import { AnchorPopover } from "@/components/site/anchor-popover";
import { Avatar } from "@/components/site/avatar";
import { CountTo } from "@/components/site/count-to";
import { InPlace } from "@/components/site/in-place";
import { SlideThumb } from "@/components/site/slide-thumb";
import { useNewPeople, useRows } from "@/hooks/use-people";
import { FIRST } from "@/lib/board";
import { LEVEL_NAME, LEVEL_ORDER } from "@/lib/levels";
import { rowsQuery } from "@/lib/query";
import { usePage } from "@/lib/store";
import type { BoardId, Level, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { rowsWithBands } from "./board-row";
import { useMyPlace } from "./use-my-place";

// The first 50 rows are server-rendered HTML. Filters and "you" act on them through CSS and data
// attributes; the rest of the board is fetched as one static JSON file only when someone filters or asks for it.
// People who built in fewer than 3 of the last 12 weeks are "resting": they hold no rank and show only under "Everyone".
const SHOWS = ["active", "everyone"] as const;
export type Show = (typeof SHOWS)[number];
const SHOW_LABEL: Record<Show, string> = {
  active: "Active",
  everyone: "Everyone",
};
/** The file lists the board first, then the resting; "Everyone" is one list by score (ties keep the board's order). */
const listFor = (all: Row[], show: Show) =>
  show === "active"
    ? all.filter((r) => r.rank != null)
    : [...all].sort((a, b) => b.score - a.score);

const rowOf = (id: string) =>
  // "Everyone" hides the first list and draws its own, so the same person can be on the page twice
  [
    ...document.querySelectorAll<HTMLElement>(
      `[data-board-list] > li[data-id="${CSS.escape(id)}"]`,
    ),
  ].find((li) => li.offsetParent);
/** Brings a row to the middle of the screen and moves focus to it. Glides when it is close; a far row is a cut,
 *  because hundreds of rows flying past tell you nothing. */
const goToRow = (li: HTMLElement) => {
  const far = Math.abs(li.getBoundingClientRect().top) > window.innerHeight * 2;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  li.querySelector<HTMLElement>(".px-nm")?.focus({ preventScroll: true });
  li.scrollIntoView({
    block: "center",
    behavior: far || still ? "instant" : "smooth",
  });
};

const useFilters = () => {
  const [show, setShow] = useQueryState(
    "show",
    parseAsStringLiteral(SHOWS).withDefault("active"),
  );
  const [levels, setLevels] = useQueryState(
    "level",
    parseAsArrayOf(parseAsString).withDefault([]),
  );
  const [years, setYears] = useQueryState(
    "year",
    parseAsArrayOf(parseAsString).withDefault([]),
  );
  const [depts, setDepts] = useQueryState(
    "dept",
    parseAsArrayOf(parseAsString).withDefault([]),
  );
  return {
    show,
    setShow,
    levels,
    setLevels,
    years,
    setYears,
    depts,
    setDepts,
  };
};
const matches = (
  r: Pick<Row, "level" | "year" | "dept">,
  levels: string[],
  years: string[],
  depts: string[],
) =>
  (!levels.length || levels.includes(r.level)) &&
  (!years.length || years.includes(r.year ?? "")) &&
  (!depts.length || depts.includes(r.dept ?? ""));
const countLevels = (list: Row[]) => {
  const c: Partial<Record<Level, number>> = {};
  for (const r of list) c[r.level] = (c[r.level] ?? 0) + 1;
  return c;
};
const sel = (attr: string, values: string[]) =>
  values.map((v) => `[data-${attr}="${CSS.escape(v)}"]`).join(",");

function Options({
  title,
  name,
  options,
  chosen,
  label,
  onToggle,
}: {
  title: string;
  name: string;
  options: string[];
  chosen: string[];
  label: (v: string) => string;
  onToggle: (v: string) => void;
}) {
  return (
    <fieldset className="m-0 border-0 p-0 py-1">
      <legend>{title}</legend>
      {options.map((v) => (
        <label key={v}>
          <input
            type="checkbox"
            name={name}
            value={v}
            checked={chosen.includes(v)}
            onChange={() => onToggle(v)}
          />
          {name === "level" && <LevelEmblem level={v as Level} animate />}
          {label(v)}
        </label>
      ))}
    </fieldset>
  );
}

/** Where you are on this board: marks your row and puts a chip in the toolbar that goes to it. It ends up in
 *  screenshots, so it says your place and never a gap. "Me" is stored only in this browser. */
function YouChip({
  board,
  show,
  levels,
  years,
  depts,
}: {
  board: BoardId;
  show: Show;
  levels: string[];
  years: string[];
  depts: string[];
}) {
  const row = useMyPlace(board);
  if (!row) return null;
  // beyond the first 50 its level comes with everyone's rows, which any filter fetches
  const inFilter =
    !row.level ||
    matches(
      { level: row.level, year: row.year ?? null, dept: row.dept ?? null },
      levels,
      years,
      depts,
    );
  const id = CSS.escape(row.id);
  const face = (
    <>
      <Avatar
        id={row.id}
        name={row.name}
        has={row.avatar}
        src={row.photo}
        size={24}
        fluid
        className="px-av"
      />
      <span className="px-you">You</span>{" "}
      {row.rank ? <span className="rk">#{row.rank}</span> : "Resting"}
    </>
  );
  return (
    <>
      <style>{`[data-board-list] > li[data-id="${id}"] .px-row{--px-day0:#fff;background:var(--px-blue-wash);box-shadow:inset 3px 0 0 var(--px-blue)}[data-board-list] > li[data-id="${id}"] .px-you{display:inline}[data-claim-card]{display:none}.px-sky-text .px-kick{--kick:inline-flex}.px-hrail > .px-connect{--connect:inline-flex}`}</style>
      {(row.rank || show === "everyone") && inFilter ? (
        <button
          type="button"
          className="px-chip px-youchip"
          onClick={() => {
            const li = rowOf(row.id);
            if (li) goToRow(li);
            // MoreRows draws the rest of the board, then goes there
            else usePage.setState({ goal: row.id });
          }}
        >
          {face}
          <span className="px-sr">go to your row</span>
        </button>
      ) : (
        // your row isn't in this list (a filter, or you're resting), so there is nowhere to go on this page
        <Link
          prefetch={false}
          href={`/u/${row.id}`}
          className="px-chip px-youchip"
        >
          {face}
          <span className="px-sr">open your profile</span>
        </Link>
      )}
    </>
  );
}

export function BoardToolbar({
  board,
  totals,
  yearOptions,
  deptOptions,
}: {
  board: BoardId;
  totals: Record<Show, number>;
  yearOptions: Record<Show, string[]>;
  deptOptions: Record<Show, string[]>;
}) {
  const f = useFilters();
  const total = totals[f.show];
  const active = f.levels.length + f.years.length + f.depts.length;
  const rows = useRows(board, active > 0);
  const shown = useMemo(
    () =>
      active && rows.data
        ? listFor(rows.data, f.show).filter((r) =>
            matches(r, f.levels, f.years, f.depts),
          ).length
        : null,
    [active, rows.data, f.show, f.levels, f.years, f.depts],
  );

  const hide = [
    f.levels.length && `[data-board-list] > li:not(${sel("level", f.levels)})`,
    f.years.length && `[data-board-list] > li:not(${sel("year", f.years)})`,
    f.depts.length && `[data-board-list] > li:not(${sel("dept", f.depts)})`,
  ].filter(Boolean);
  const toggle = (
    list: string[],
    set: (v: string[] | null) => unknown,
    v: string,
  ) => {
    const next = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
    set(next.length ? next : null);
  };
  const chips = [
    ...f.levels.map((v) => ({
      label: LEVEL_NAME[v as Level] ?? v,
      off: () => toggle(f.levels, f.setLevels, v),
    })),
    ...f.years.map((v) => ({
      label: `${v} year`,
      off: () => toggle(f.years, f.setYears, v),
    })),
    ...f.depts.map((v) => ({
      label: v,
      off: () => toggle(f.depts, f.setDepts, v),
    })),
  ];

  return (
    <>
      {hide.length > 0 && <style>{`${hide.join(",")}{display:none}`}</style>}
      {active > 0 && shown === 0 && (
        <style>{"#board-empty{display:flex}"}</style>
      )}
      <div className="tools">
        <YouChip
          board={board}
          show={f.show}
          levels={f.levels}
          years={f.years}
          depts={f.depts}
        />
        <button
          type="button"
          className={cn("px-chip px-filter", active > 0 && "on")}
          popoverTarget="board-filter"
        >
          <PixelSprite name="filter" />
          <span className="lb">Filter</span>
          {active > 0 && <span>{active}</span>}
        </button>
        <AnchorPopover id="board-filter" />
        <div id="board-filter" popover="auto" className="px-pop">
          <Options
            title="Level"
            name="level"
            options={LEVEL_ORDER}
            chosen={f.levels}
            label={(v) => LEVEL_NAME[v as Level]}
            onToggle={(v) => toggle(f.levels, f.setLevels, v)}
          />
          {yearOptions[f.show].length > 1 && (
            <Options
              title="Year"
              name="year"
              options={yearOptions[f.show]}
              chosen={f.years}
              label={(v) => `${v} year`}
              onToggle={(v) => toggle(f.years, f.setYears, v)}
            />
          )}
          {deptOptions[f.show].length > 1 && (
            <Options
              title="Department"
              name="dept"
              options={deptOptions[f.show]}
              chosen={f.depts}
              label={(v) => v}
              onToggle={(v) => toggle(f.depts, f.setDepts, v)}
            />
          )}
        </div>
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={c.off}
            className="px-chip on"
            aria-label={`Remove filter ${c.label}`}
          >
            {c.label}
            <PixelSprite name="close" />
          </button>
        ))}
        {totals.everyone > totals.active && (
          <fieldset className="px-tabs">
            <legend className="px-sr">who to show</legend>
            {SHOWS.map((s) => (
              <label key={s}>
                <input
                  type="radio"
                  name="show"
                  value={s}
                  checked={f.show === s}
                  onChange={() => f.setShow(s)}
                  className="sr-only"
                />
                {SHOW_LABEL[s]}
              </label>
            ))}
            <SlideThumb group="show" active={f.show} />
          </fieldset>
        )}
        <p className="px-status" aria-live="polite">
          {active ? (
            shown == null ? (
              // when the rest can't load, MoreRows says so below; the filter still works on the rows already here
              rows.isError ? null : (
                "Filtering…"
              )
            ) : (
              <span>
                <CountTo value={shown} from={total} /> of {total} shown
              </span>
            )
          ) : null}
        </p>
      </div>
    </>
  );
}

function Shown(views: Record<Show, ReactNode>) {
  return views[useFilters().show];
}
/** Anything that counts people, drawn for whoever the board is showing. The HTML ships with "Active". */
export function ByShow(views: Record<Show, ReactNode>) {
  return (
    <Suspense fallback={views.active}>
      <Shown {...views} />
    </Suspense>
  );
}

/** Who "Everyone" adds, in one line, while it is on. */
export function RestingNote({ board }: { board: BoardId }) {
  const { show } = useFilters();
  if (show === "active") return null;
  return (
    <p className="px-bqnote">
      {board === "github"
        ? "Resting means active on GitHub in fewer than 3 of the last 12 weeks. They keep their score, and get a rank in their third active week."
        : "Resting means nothing solved on LeetCode in the last 90 days. They keep their score, and get a rank again the day after they're back."}
    </p>
  );
}

/** What the HTML ships with: the same toolbar, idle until the URL is read. */
export function BoardToolbarStatic() {
  return (
    <div className="tools">
      <button type="button" className="px-chip px-filter" disabled>
        <PixelSprite name="filter" />
        <span className="lb">Filter</span>
      </button>
    </div>
  );
}

/** Also what stands there until the page has started, so what is under the board doesn't move. */
export function ShowAll({
  count,
  ...press
}: { count: number } & Pick<
  ComponentProps<"button">,
  "onClick" | "onPointerEnter"
>) {
  if (count <= FIRST) return null;
  return (
    <div className="px-more">
      <span className="px-status">
        Showing {FIRST} of {count}
      </span>
      <button type="button" className="px-btn" {...press}>
        Show all {count}
      </button>
    </div>
  );
}

/** Rows after the first 50: loaded and drawn only when filtering or "Show all" needs them. "Everyone" draws the whole
 *  list here, resting people among the rest, in place of the first 50. */
export function MoreRows({ board, total }: { board: BoardId; total: number }) {
  const f = useFilters();
  const everyone = f.show === "everyone";
  const filtered = f.levels.length + f.years.length + f.depts.length > 0;
  const [open, setOpen] = useState(false);
  const want = open || filtered || everyone;
  // someone who joined since the build belongs in the first 50, which are HTML: draw those here again with them in it
  const news = useNewPeople();
  const fresh =
    board === "github" &&
    !!news?.some((n) => n.rank !== null && n.rank <= FIRST);
  const none = !everyone && !fresh && total <= FIRST;
  const client = useQueryClient();
  const {
    data: all,
    isError: failed,
    isFetching,
    refetch,
  } = useRows(board, (want && !none) || fresh);
  const list = useMemo(() => all && listFor(all, f.show), [all, f.show]);
  // until the rows are here, the HTML ones stay
  const start = everyone || (fresh && list) ? 0 : FIRST;
  const count = list && !everyone ? list.length : total;
  const goal = usePage((s) => s.goal);
  useEffect(() => {
    if (goal) setOpen(true);
  }, [goal]);
  useEffect(() => {
    if (!goal || !open || !all) return;
    const li = rowOf(goal);
    if (li) goToRow(li);
    usePage.setState({ goal: null });
  }, [goal, open, all]);
  // leaving the board before the rows came: don't jump on the next one
  useEffect(() => () => usePage.setState({ goal: null }), []);

  // Kept between renders: a press renders this twice (nuqs answers at once, then Next's router says the URL changed), and
  // filters hide rows with CSS, so neither has anything to draw again.
  const last = want ? undefined : FIRST;
  const rows = useMemo(
    () =>
      list &&
      (want || fresh) &&
      rowsWithBands(
        list.slice(start, last),
        board,
        start,
        countLevels(list),
        list[start - 1]?.level ?? null,
        list.length,
      ),
    [list, board, start, last, want, fresh],
  );

  if (none) return null;
  const rest = !want && (
    <ShowAll
      count={count}
      onClick={() => setOpen(true)}
      onPointerEnter={() => void client.prefetchQuery(rowsQuery(board))}
    />
  );
  if (rows)
    return (
      <>
        {start === 0 && <style>{"#board-list{display:none}"}</style>}
        <InPlace of={all} where="#board-more" />
        <ol
          id="board-more"
          data-board-list
          aria-label={
            everyone
              ? "all students"
              : fresh
                ? "ranked students"
                : "more ranked students"
          }
          className="px-lb"
        >
          {rows}
        </ol>
        {rest}
      </>
    );
  if (want)
    return (
      <div className="px-more">
        <output className="px-status">
          {failed && !isFetching
            ? "Couldn't load the rest of the board."
            : "Loading the rest…"}
        </output>
        {failed && !isFetching && (
          <button type="button" className="px-btn" onClick={() => refetch()}>
            Try again
          </button>
        )}
      </div>
    );
  return rest;
}

export function ClearFilters() {
  const f = useFilters();
  return (
    <button
      type="button"
      className="px-btn"
      onClick={() => {
        f.setLevels(null);
        f.setYears(null);
        f.setDepts(null);
      }}
    >
      Clear filters
    </button>
  );
}

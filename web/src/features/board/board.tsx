"use client";

import Link from "next/link";
import {
  parseAsArrayOf,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";
import { useEffect, useState } from "react";
import { LevelEmblem } from "@/components/pixel/emblem";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { CountTo } from "@/components/site/count-to";
import { SlideThumb } from "@/components/site/slide-thumb";
import { useMe } from "@/hooks/use-me";
import { asset } from "@/lib/base";
import { FIRST } from "@/lib/board";
import { LEVEL_NAME, LEVEL_ORDER } from "@/lib/levels";
import type { BoardId, Level, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { rowsWithBands } from "./board-row";

// The first 50 rows are server-rendered HTML. Filters and "you" act on them through CSS and data
// attributes; the rest of the board is fetched as one static JSON file only when someone filters or asks for it.
// People who built in fewer than 3 of the last 12 weeks are "resting": they hold no rank and show only under "Everyone".
const SHOWS = ["active", "everyone"] as const;
type Show = (typeof SHOWS)[number];
const SHOW_LABEL: Record<Show, string> = {
  active: "Active",
  everyone: "Everyone",
};
/** The file lists the board first, then the resting; "Everyone" is one list by score (ties keep the board's order). */
const listFor = (all: Row[], show: Show) =>
  show === "active"
    ? all.filter((r) => r.rank != null)
    : [...all].sort((a, b) => b.score - a.score);

const cache = new Map<BoardId, Promise<Row[]>>();
const allRows = (board: BoardId) => {
  let p = cache.get(board);
  if (!p) {
    p = fetch(asset(`/rows/${board}`)).then((r) =>
      r.ok
        ? (r.json() as Promise<Row[]>)
        : Promise.reject(new Error(String(r.status))),
    );
    p.catch(() => cache.delete(board));
    cache.set(board, p);
  }
  return p;
};

// Asks MoreRows to draw the rest of the board, then go to this row.
const GO = "board:go";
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

const SEGMENT =
  "relative cursor-pointer rounded-[9px] px-3 py-1.5 text-[13px] has-[:focus-visible]:outline-2";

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
  const me = useMe();
  const [row, setRow] = useState<Row | null>(null);
  useEffect(() => {
    if (!me) return setRow(null);
    let live = true;
    allRows(board).then(
      (all) => {
        if (!live) return;
        setRow(all.find((r) => r.id === me) ?? null);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [me, board]);
  if (!row) return null;
  const id = CSS.escape(row.id);
  const face = (
    <>
      <Avatar
        id={row.id}
        name={row.name}
        has={row.avatar}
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
      <style>{`[data-board-list] > li[data-id="${id}"] .px-row{--px-day0:#fff;background:var(--px-blue-wash);box-shadow:inset 3px 0 0 var(--px-blue)}[data-board-list] > li[data-id="${id}"] .px-you{display:inline}[data-claim-card]{display:none}`}</style>
      {(row.rank || show === "everyone") &&
      matches(row, levels, years, depts) ? (
        <button
          type="button"
          className="px-chip px-youchip"
          onClick={() => {
            const li = rowOf(row.id);
            if (li) goToRow(li);
            else window.dispatchEvent(new CustomEvent(GO, { detail: row.id }));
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
  yearOptions: string[];
  deptOptions: string[];
}) {
  const f = useFilters();
  const total = totals[f.show];
  const active = f.levels.length + f.years.length + f.depts.length;
  const [shown, setShown] = useState<number | null>(null);

  // Place the native popover under its button (no anchor positioning needed, works in every browser).
  useEffect(() => {
    const pop = document.getElementById("board-filter");
    const btn = document.querySelector<HTMLElement>(
      '[popovertarget="board-filter"]',
    );
    if (!pop || !btn) return;
    const place = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open") return;
      const r = btn.getBoundingClientRect();
      const h = pop.offsetHeight;
      const below = r.bottom + 6;
      // open below the button, or above it when the screen has no room below
      pop.style.top = `${below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 6) : below}px`;
      // a button on the right half opens its popover leftwards, so the panel stays over the content it belongs to
      const w = pop.offsetWidth;
      const left =
        r.left + r.width / 2 > window.innerWidth / 2 ? r.right - w : r.left;
      pop.style.left = `${Math.max(8, Math.min(left, window.innerWidth - w - 8))}px`;
    };
    pop.addEventListener("toggle", place);
    return () => pop.removeEventListener("toggle", place);
  }, []);
  useEffect(() => {
    if (!active) return setShown(null);
    let live = true;
    allRows(board).then(
      (all) =>
        live &&
        setShown(
          listFor(all, f.show).filter((r) =>
            matches(r, f.levels, f.years, f.depts),
          ).length,
        ),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [board, active, f.show, f.levels, f.years, f.depts]);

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
          className={cn("px-chip", active > 0 && "on")}
          popoverTarget="board-filter"
        >
          <PixelSprite name="filter" />
          Filter{active ? ` · ${active}` : ""}
        </button>
        <div id="board-filter" popover="auto" className="px-pop">
          <Options
            title="Level"
            name="level"
            options={LEVEL_ORDER}
            chosen={f.levels}
            label={(v) => LEVEL_NAME[v as Level]}
            onToggle={(v) => toggle(f.levels, f.setLevels, v)}
          />
          {yearOptions.length > 1 && (
            <Options
              title="Year"
              name="year"
              options={yearOptions}
              chosen={f.years}
              label={(v) => `${v} year`}
              onToggle={(v) => toggle(f.years, f.setYears, v)}
            />
          )}
          {deptOptions.length > 1 && (
            <Options
              title="Department"
              name="dept"
              options={deptOptions}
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
          <fieldset className="px-tabs m-0 border-0">
            <legend className="px-sr">who to show</legend>
            {SHOWS.map((s) => (
              <label key={s} className={SEGMENT}>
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
              "Filtering…"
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
      <button type="button" className="px-chip" disabled>
        <PixelSprite name="filter" />
        Filter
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
  const [all, setAll] = useState<Row[] | null>(null);
  const list = all && listFor(all, f.show);
  const start = everyone ? 0 : FIRST;
  const [failed, setFailed] = useState(false);
  const want = open || filtered || everyone;
  const none = !everyone && total <= FIRST;
  const [goal, setGoal] = useState<string | null>(null);
  useEffect(() => {
    const go = (e: Event) => {
      setOpen(true);
      setGoal((e as CustomEvent<string>).detail);
    };
    window.addEventListener(GO, go);
    return () => window.removeEventListener(GO, go);
  }, []);
  useEffect(() => {
    if (!goal || !all) return;
    const li = rowOf(goal);
    if (li) goToRow(li);
    setGoal(null);
  }, [goal, all]);
  useEffect(() => {
    if (!want || all || none) return;
    allRows(board).then(
      (rows) => setAll(rows),
      () => setFailed(true),
    );
  }, [want, all, board, none]);

  if (none) return null;
  if (want && list)
    return (
      <>
        {everyone && <style>{"#board-list{display:none}"}</style>}
        <ol
          data-board-list
          aria-label={everyone ? "all students" : "more ranked students"}
          className="px-lb"
        >
          {rowsWithBands(
            list.slice(start),
            board,
            start,
            countLevels(list),
            list[start - 1]?.level ?? null,
            list.length,
          )}
        </ol>
      </>
    );
  if (want)
    return (
      <p className="px-more px-status">
        {failed
          ? "Couldn't load the rest of the board. Check your connection and try again."
          : "Loading the rest…"}
      </p>
    );
  return (
    <div className="px-more">
      <span className="px-status">
        Showing {FIRST} of {total}
      </span>
      <button
        type="button"
        className="px-btn"
        onClick={() => setOpen(true)}
        onPointerEnter={() => void allRows(board).catch(() => undefined)}
      >
        Show all {total}
      </button>
    </div>
  );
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

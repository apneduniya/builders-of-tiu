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
import { useMe } from "@/hooks/use-me";
import { asset } from "@/lib/base";
import { FIRST } from "@/lib/board";
import { gapText } from "@/lib/format";
import { LEVEL_NAME, LEVEL_ORDER, topPct } from "@/lib/levels";
import type { BoardId, Level, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { rowsWithBands } from "./board-row";
import type { Range } from "./movement";

// The first 50 rows are server-rendered HTML. Filters, range and "you" act on them through CSS and data
// attributes; the rest of the board is fetched as one static JSON file only when someone filters or asks for it.
const RANGES = ["d7", "d30", "d365"] as const;
const RANGE_LABEL: Record<Range, string> = {
  d7: "7 days",
  d30: "30 days",
  d365: "1 year",
};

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

const useFilters = () => {
  const [range, setRange] = useQueryState(
    "range",
    parseAsStringLiteral(RANGES).withDefault("d7"),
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
    range,
    setRange,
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

export function BoardToolbar({
  board,
  total,
  hasHistory,
  yearOptions,
  deptOptions,
}: {
  board: BoardId;
  total: number;
  hasHistory: boolean;
  yearOptions: string[];
  deptOptions: string[];
}) {
  const f = useFilters();
  const active = f.levels.length + f.years.length + f.depts.length;
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    const list = document.getElementById("board-list");
    if (list) list.dataset.range = f.range;
  }, [f.range]);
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
          all.filter((r) => matches(r, f.levels, f.years, f.depts)).length,
        ),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [board, active, f.levels, f.years, f.depts]);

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
  const showRange = hasHistory && board !== "graduates";

  return (
    <>
      {hide.length > 0 && <style>{`${hide.join(",")}{display:none}`}</style>}
      {active > 0 && shown === 0 && (
        <style>{"#board-empty{display:flex}"}</style>
      )}
      <div className="tools">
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
        {showRange && (
          <fieldset className="px-tabs m-0 border-0">
            <legend className="px-sr">movement over</legend>
            {RANGES.map((r) => (
              <label
                key={r}
                className="cursor-pointer rounded-full px-3 py-1.5 text-[13px] has-[:checked]:bg-white has-[:checked]:shadow-[0_0_0_1px_var(--px-line)] has-[:focus-visible]:outline-2"
              >
                <input
                  type="radio"
                  name="range"
                  value={r}
                  checked={f.range === r}
                  onChange={() => f.setRange(r)}
                  className="sr-only"
                />
                {RANGE_LABEL[r]}
              </label>
            ))}
          </fieldset>
        )}
        <p className="px-status" aria-live="polite">
          {active
            ? shown == null
              ? "Filtering…"
              : `${shown} of ${total} shown`
            : board === "graduates"
              ? "Listed by score, never ranked"
              : null}
        </p>
      </div>
    </>
  );
}

/** What the HTML ships with: the same toolbar, idle until the URL is read. */
export function BoardToolbarStatic({ board }: { board: BoardId }) {
  return (
    <div className="tools">
      <button type="button" className="px-chip" disabled>
        <PixelSprite name="filter" />
        Filter
      </button>
      {board === "graduates" && (
        <p className="px-status">Listed by score, never ranked</p>
      )}
    </div>
  );
}

/** Rows after the first 50: loaded and drawn only when filtering or "Show all" needs them. */
export function MoreRows({ board, total }: { board: BoardId; total: number }) {
  const f = useFilters();
  const filtered = f.levels.length + f.years.length + f.depts.length > 0;
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState<Row[] | null>(null);
  const rest = all ? all.slice(FIRST) : null;
  const [failed, setFailed] = useState(false);
  const want = open || filtered;
  useEffect(() => {
    if (!want || all || total <= FIRST) return;
    allRows(board).then(
      (rows) => setAll(rows),
      () => setFailed(true),
    );
  }, [want, all, board, total]);

  if (total <= FIRST) return null;
  if (want && rest)
    return (
      <ol
        data-board-list
        aria-label="more ranked students"
        className={board === "graduates" ? "px-lb grad" : "px-lb"}
      >
        {rowsWithBands(
          rest,
          board,
          FIRST,
          countLevels(all ?? []),
          all?.[FIRST - 1]?.level ?? null,
          total,
        )}
      </ol>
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

/** Your row, highlighted, and a pinned bar with the gap to the next place. "Me" is stored only in this browser. */
export function MeBar({ board }: { board: BoardId }) {
  const me = useMe();
  const [info, setInfo] = useState<{
    row: Row;
    ahead: Row | null;
    total: number;
  } | null>(null);
  useEffect(() => {
    if (!me || board === "graduates") return setInfo(null);
    let live = true;
    allRows(board).then(
      (all) => {
        if (!live) return;
        const row = all.find((r) => r.id === me);
        setInfo(
          row?.rank
            ? {
                row,
                ahead: all.find((r) => r.rank === row.rank! - 1) ?? null,
                total: all.length,
              }
            : null,
        );
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [me, board]);
  if (!info) return null;
  const { row, ahead, total } = info;
  const id = CSS.escape(row.id);
  return (
    <>
      <style>{`[data-board-list] > li[data-id="${id}"] .px-row{background:var(--px-blue-wash);box-shadow:inset 3px 0 0 var(--px-blue)}[data-board-list] > li[data-id="${id}"] .px-you{display:inline}[data-claim-card]{display:none}`}</style>
      <Link prefetch={false} href={`/u/${row.id}`} className="px-youbar">
        <Avatar
          id={row.id}
          name={row.name}
          has={row.avatar}
          size={32}
          className="px-av"
        />
        <b>You · #{row.rank}</b>
        <span>
          BQ {row.bq.toFixed(1)} · top {topPct(row.rank!, total)}%
          {ahead
            ? ` · ${gapText(ahead.bq, row.bq, ahead.score, row.score)} behind #${ahead.rank}`
            : ""}
        </span>
        <em>Open</em>
      </Link>
    </>
  );
}

"use client";

import Link from "next/link";
import {
  parseAsArrayOf,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";
import { useEffect, useState } from "react";
import { ArrowRight2, CloseCircle, Filter } from "reicon-react";
import { Avatar } from "@/components/site/avatar";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { asset } from "@/lib/base";
import { FIRST } from "@/lib/board";
import { gapText } from "@/lib/format";
import { LEVEL_LABEL, LEVEL_ORDER } from "@/lib/levels";
import type { BoardId, Level, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoardRow } from "./board-row";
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
    <fieldset className="flex flex-col gap-0.5 py-1.5">
      <legend className="px-2 pb-1 text-xs font-medium text-muted-foreground">
        {title}
      </legend>
      {options.map((v) => (
        <label
          key={v}
          className="flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-muted has-[:focus-visible]:bg-muted"
        >
          <input
            type="checkbox"
            name={name}
            value={v}
            checked={chosen.includes(v)}
            onChange={() => onToggle(v)}
            className="size-4 accent-foreground"
          />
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
      label: LEVEL_LABEL[v as Level] ?? v,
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
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className={cn("rounded-full", active && "border-foreground/40")}
          popoverTarget="board-filter"
        >
          <Filter size={14} aria-hidden />
          Filter{active ? ` · ${active}` : ""}
        </Button>
        <div
          id="board-filter"
          popover="auto"
          className="fixed m-0 w-60 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
        >
          <Options
            title="Level"
            name="level"
            options={LEVEL_ORDER}
            chosen={f.levels}
            label={(v) => LEVEL_LABEL[v as Level]}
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
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-medium text-background"
            aria-label={`Remove filter ${c.label}`}
          >
            {c.label}
            <CloseCircle size={14} aria-hidden />
          </button>
        ))}
        {showRange && (
          <fieldset className="ml-auto inline-flex rounded-lg border border-input p-0.5 text-xs">
            <legend className="sr-only">Movement over</legend>
            {RANGES.map((r) => (
              <label
                key={r}
                className="cursor-pointer rounded-md px-3 py-1.5 text-muted-foreground has-[:checked]:bg-foreground has-[:checked]:text-background has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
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
        <p
          className={cn(
            "text-xs text-muted-foreground",
            !showRange && "ml-auto",
          )}
          aria-live="polite"
        >
          {active
            ? shown == null
              ? "Filtering…"
              : `${shown} of ${total} shown`
            : board === "graduates"
              ? "Listed by score, never ranked"
              : "Ranked by score"}
        </p>
      </div>
    </>
  );
}

/** What the HTML ships with: the same toolbar, idle until the URL is read. */
export function BoardToolbarStatic({ board }: { board: BoardId }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" className="rounded-full" disabled>
        <Filter size={14} aria-hidden />
        Filter
      </Button>
      <p className="ml-auto text-xs text-muted-foreground">
        {board === "graduates"
          ? "Listed by score, never ranked"
          : "Ranked by score"}
      </p>
    </div>
  );
}

/** Rows after the first 50: loaded and drawn only when filtering or "Show all" needs them. */
export function MoreRows({ board, total }: { board: BoardId; total: number }) {
  const f = useFilters();
  const filtered = f.levels.length + f.years.length + f.depts.length > 0;
  const [open, setOpen] = useState(false);
  const [rest, setRest] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const want = open || filtered;
  useEffect(() => {
    if (!want || rest || total <= FIRST) return;
    allRows(board).then(
      (all) => setRest(all.slice(FIRST)),
      () => setFailed(true),
    );
  }, [want, rest, board, total]);

  if (total <= FIRST) return null;
  if (want && rest)
    return (
      <ol
        data-board-list
        aria-label="More ranked students"
        className="border-t border-border"
      >
        {rest.map((r, i) => (
          <BoardRow key={r.id} row={r} board={board} index={FIRST + i} />
        ))}
      </ol>
    );
  if (want)
    return (
      <p className="border-t border-border px-6 py-6 text-center text-sm text-muted-foreground">
        {failed
          ? "Couldn't load the rest of the board. Check your connection and try again."
          : "Loading the rest…"}
      </p>
    );
  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-4 sm:px-6">
      <span className="text-sm text-muted-foreground">
        Showing{" "}
        <span className="font-mono text-foreground tabular-nums">{FIRST}</span>{" "}
        of{" "}
        <span className="font-mono text-foreground tabular-nums">{total}</span>
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        onPointerEnter={() => void allRows(board).catch(() => undefined)}
      >
        Show all {total}
      </Button>
    </div>
  );
}

export function ClearFilters() {
  const f = useFilters();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        f.setLevels(null);
        f.setYears(null);
        f.setDepts(null);
      }}
    >
      Clear filters
    </Button>
  );
}

/** Your row, highlighted, and a pinned bar with the gap to the next place. "Me" is stored only in this browser. */
export function MeBar({ board }: { board: BoardId }) {
  const me = useMe();
  const [info, setInfo] = useState<{ row: Row; ahead: Row | null } | null>(
    null,
  );
  useEffect(() => {
    if (!me || board === "graduates") return setInfo(null);
    let live = true;
    allRows(board).then(
      (all) => {
        if (!live) return;
        const row = all.find((r) => r.id === me);
        setInfo(
          row?.rank
            ? { row, ahead: all.find((r) => r.rank === row.rank! - 1) ?? null }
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
  const { row, ahead } = info;
  const id = CSS.escape(row.id);
  return (
    <>
      <style>{`[data-board-list] > li[data-id="${id}"]{background:var(--brand-soft)}[data-board-list] > li[data-id="${id}"] [data-rank-num]{color:var(--brand);font-weight:600}[data-board-list] > li[data-id="${id}"] [data-you]{display:inline-block}[data-board-list] > li[data-id="${id}"] .text-faint{color:var(--muted-foreground)}`}</style>
      <Link
        prefetch={false}
        href={`/u/${row.id}`}
        className="fixed inset-x-3 bottom-3 z-30 flex items-center gap-3 rounded-2xl bg-foreground px-4 py-3 text-background shadow-[0_10px_30px_rgba(0,0,0,0.18)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-80"
      >
        <span className="font-mono text-lg tabular-nums">#{row.rank}</span>
        <Avatar id={row.id} name={row.name} has={row.avatar} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            You, {row.name.split(" ")[0]}
          </span>
          <span className="block truncate text-xs opacity-70">
            {ahead
              ? `${gapText(ahead.bq, row.bq, ahead.score, row.score)} behind #${ahead.rank}`
              : "Top of the board"}
          </span>
        </span>
        <ArrowRight2 size={16} aria-hidden className="opacity-70" />
      </Link>
    </>
  );
}

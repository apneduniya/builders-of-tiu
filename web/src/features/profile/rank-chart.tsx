"use client";

import Link from "next/link";
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Avatar } from "@/components/site/avatar";
import { Delta } from "@/features/board/movement";
import { pathOf, type Race, spread } from "./race";
import { type Reading, rankHeadline } from "./rank-headline";

/** a row for a place, tall enough for a photo and a finger */
const ROW = 36;
const TALL = 5 * ROW;
/** what a move between two days gets to happen in, so that no climb looks like a cliff */
const gapFor = (width: number) => (width >= 480 ? 104 : width >= 250 ? 84 : 66);

/** The heading's line: the rank on a day, and how far that is from the first one. */
function Line({
  first,
  on,
  now,
}: {
  first: Reading;
  on: Reading;
  now: boolean;
}) {
  const gain = first.rank - on.rank;
  return (
    <span className="px-meta">
      <span className="px-sr">{rankHeadline(first, on, now)}</span>
      <span className="px-race-now" aria-hidden>
        <b>#{on.rank}</b> {now ? "now" : `on ${on.label}`}
        {on !== first &&
          (gain ? (
            <>
              <Delta d={gain} label="" /> since {first.label}
            </>
          ) : (
            `, same as on ${first.label}`
          ))}
      </span>
    </span>
  );
}

/**
 * Rank over time: a row per place, a line per person who held it, ending at whoever is there now. This person's line is
 * the ink one. When they came too far for a row each, their line is alone and only its ends are numbered.
 */
export function RankChart({ race }: { race: Race }) {
  const { ago, labels, from, to, close, me, others } = race;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  // the section is hidden until "All stats" is picked, so its width can arrive late
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(([e]) => {
      setWidth(Math.floor(e!.contentRect.width));
      setAt(null); // the day being read may not be drawn at the new width
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  const last = ago.length - 1;
  const on = at ?? last;
  const readings = me.ranks.map((rank, i) => ({ label: labels[i]!, rank }));
  const now = me.ranks[last]!;

  const height = close ? (to - from + 1) * ROW : TALL;
  const y = (rank: number) =>
    Math.round(
      ROW / 2 + ((rank - from) / Math.max(1, to - from)) * (height - ROW),
    );
  const days = width ? spread(ago, width, gapFor(width)) : [];
  // evenly apart: every one carries its date, and a day nobody saved leaves no hole
  const x = (i: number) =>
    Math.round((days.indexOf(i) / Math.max(1, days.length - 1)) * width);
  const line = (ranks: (number | null)[]) =>
    pathOf(
      days.flatMap((i) =>
        ranks[i] == null ? [] : [{ x: x(i), y: y(ranks[i]) }],
      ),
    );
  const places = close
    ? Array.from({ length: to - from + 1 }, (_, i) => from + i)
    : [from, to, now].filter(
        (r, i, a) =>
          a.indexOf(r) === i &&
          (i < 2 || a.slice(0, 2).every((e) => Math.abs(y(e) - y(r)) >= 20)),
      );
  const here = [me, ...others].filter((r) => {
    const rank = r.ranks[last];
    return rank != null && rank >= from && rank <= to;
  });

  const point = (e: PointerEvent) => {
    if (!width || !box.current) return;
    const to = e.clientX - box.current.getBoundingClientRect().left;
    setAt(
      days.reduce((i, j) =>
        Math.abs(x(j) - to) < Math.abs(x(i) - to) ? j : i,
      ),
    );
  };
  const key = (e: KeyboardEvent) => {
    const k = days.indexOf(on);
    const next = {
      ArrowLeft: k - 1,
      ArrowDown: k - 1,
      ArrowRight: k + 1,
      ArrowUp: k + 1,
      Home: 0,
      End: days.length - 1,
    }[e.key];
    if (e.key === "Escape") setAt(null);
    else if (next != null)
      setAt(days[Math.max(0, Math.min(days.length - 1, next))]!);
    else return;
    e.preventDefault();
  };

  return (
    <>
      <div className="px-sechead">
        <h2 id="history-title">Rank over time</h2>
        <Line first={readings[0]!} on={readings[on]!} now={on === last} />
      </div>
      <div className="px-fig px-race">
        <ol className="rows" style={{ height }} aria-hidden>
          {places.map((r) => (
            <li
              key={r}
              data-on={r === me.ranks[on] || undefined}
              style={{ top: y(r) }}
            >
              <span>#{r}</span>
            </li>
          ))}
        </ol>
        <div
          ref={box}
          className="days"
          role="slider"
          tabIndex={0}
          aria-label="Rank by day"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={on}
          aria-valuetext={rankHeadline(
            readings[0]!,
            readings[on]!,
            on === last,
          )}
          onPointerMove={point}
          onPointerDown={point}
          // a finger's reading stays until it taps somewhere else
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setAt(null);
          }}
          onBlur={() => setAt(null)}
          onKeyDown={key}
        >
          {width > 0 && (
            <>
              <svg className="lines" height={height} aria-hidden>
                {others.map((o) => (
                  <path key={o.id} d={line(o.ranks)} />
                ))}
                <path className="cut" d={line(me.ranks)} />
                <path className="me" d={line(me.ranks)} />
              </svg>
              {days.slice(0, -1).map((i) => (
                <i
                  key={i}
                  className="dot"
                  data-on={i === at || undefined}
                  style={{ left: x(i), top: y(me.ranks[i]!) }}
                />
              ))}
              {at !== null && (
                <span className="at" style={{ left: x(on), height }} />
              )}
              {days.map((i) => (
                <span
                  key={i}
                  className="d"
                  data-on={i === on || undefined}
                  style={{ left: x(i) }}
                >
                  {labels[i]}
                </span>
              ))}
            </>
          )}
        </div>
        <ul className="who">
          {here.map((r) => {
            const face = (
              <>
                <Avatar
                  id={r.id}
                  name={r.name}
                  has={r.avatar}
                  size={28}
                  fluid
                  className="face"
                />
                <b>{r.name}</b>
              </>
            );
            return (
              <li key={r.id} style={{ top: y(r.ranks[last]!) }}>
                {r.id === me.id ? (
                  <span data-me>{face}</span>
                ) : (
                  <Link
                    href={`/u/${r.id}`}
                    prefetch={false}
                    aria-label={r.name}
                  >
                    {face}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

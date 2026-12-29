"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  Fragment,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { useMe } from "@/hooks/use-me";
import { useSearchIndex } from "@/hooks/use-people";
import { asset } from "@/lib/base";
import { dropRecent, pushRecent, useDevice, usePage } from "@/lib/store";
import { track } from "@/lib/track";
import type { SearchEntry } from "@/lib/types";
import { match, terms } from "./match";

/** How many people are drawn after each key (a phone shows about 14), and added each time the end of them comes near. */
const FIRST = 40;
const MORE = 80;
const START = { from: 0, to: FIRST };

/** Marks where the query's words occur, so a match through a username isn't a mystery. */
function Hi({ text, q }: { text: string; q: string[] }): ReactNode {
  if (!q.length) return text;
  const low = text.toLowerCase();
  const hit = new Array<boolean>(text.length).fill(false);
  for (const t of q)
    for (let i = low.indexOf(t); i !== -1; i = low.indexOf(t, i + 1))
      hit.fill(true, i, i + t.length);
  const out: ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && hit[j] === hit[i]) j++;
    const s = text.slice(i, j);
    out.push(
      hit[i] ? <mark key={i}>{s}</mark> : <Fragment key={i}>{s}</Fragment>,
    );
    i = j;
  }
  return out;
}

/**
 * Empty room, as tall as the people above or below who aren't drawn, so the scrollbar is right. Well before it is on the
 * screen it asks for the next ones, enough to reach where the list is: a dragged scrollbar can land far inside it.
 */
function Room({
  people,
  above,
  onNear,
}: {
  people: number;
  above?: boolean;
  onNear: (people: number) => void;
}) {
  const room = useRef<HTMLDivElement>(null);
  // before paint, so the rows on the screen never move. It starts over with each batch (onNear is new then): an observer
  // only speaks up on a change, and the room can still be near
  useLayoutEffect(() => {
    const el = room.current;
    const list = el?.closest(".px-pal-list");
    const row = list?.querySelector(".px-pal-row");
    if (!el || !list || !row) return;
    const { height } = row.getBoundingClientRect(); // every row is as tall as the next
    el.style.height = `${people * height}px`;
    const near = new IntersectionObserver(
      (seen) => {
        // a slow phone hands over several at once: the last one is how things are now
        const e = seen.at(-1);
        if (!e?.isIntersecting || !e.rootBounds) return;
        const reach = above
          ? e.boundingClientRect.bottom - e.rootBounds.top
          : e.rootBounds.bottom - e.boundingClientRect.top;
        onNear(Math.ceil(reach / height));
      },
      { root: list, rootMargin: "1200px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, [people, above, onNear]);
  // never what the browser holds still when rows take its place: it would carry the list along to the far end
  return <div ref={room} aria-hidden style={{ overflowAnchor: "none" }} />;
}

/** Kept between renders (memo), so adding people to the end draws only the new ones. */
const Row = memo(function Row({
  p,
  q,
  you,
  group,
  nth,
  of,
  onPick,
  onRemove,
}: {
  p: SearchEntry;
  q: string[];
  you: boolean;
  group: string;
  /** Place in the whole list and its length, for screen readers: not every row is on the page. */
  nth: number;
  of: number;
  onPick: (p: SearchEntry) => void;
  /** Recent rows only: forget this person from the recent list. */
  onRemove?: (id: string) => void;
}) {
  const handle = p.github ?? p.leetcode ?? "";
  return (
    <Command.Item
      value={`${group}:${p.id}`}
      onSelect={() => {
        // where they were found, not what was typed
        track("search result opened", {
          from: q.length ? "typed" : group,
          place: nth,
        });
        onPick(p);
      }}
      aria-posinset={nth}
      aria-setsize={of}
      className="px-pal-row"
      data-you={you || undefined}
      data-recent={onRemove ? true : undefined}
    >
      <Avatar id={p.id} name={p.name} has={p.avatar} src={p.photo} size={32} />
      <span className="who">
        <span className="nm">
          <span className="t">
            <Hi text={p.name} q={q} />
          </span>
          <NameMarks claimed={p.claimed} level={p.level} still />
          {you && <span className="you">You</span>}
        </span>
        <span className="sub" translate="no">
          @<Hi text={handle} q={q} />
          {p.year && ` · ${p.year} year`}
        </span>
      </span>
      <span className="nums">
        {p.gh != null && (
          <span className="rk">
            <PixelSprite name="github" size={12} label="GitHub rank" />#{p.gh}
          </span>
        )}
        {p.lc != null && (
          <span className="rk">
            <PixelSprite name="leetcode" size={12} label="LeetCode rank" />#
            {p.lc}
          </span>
        )}
        {p.bq != null && (
          <span className="bq" title="BQ, out of 10">
            {p.bq.toFixed(1)}
          </span>
        )}
      </span>
      {onRemove && (
        <button
          type="button"
          className="rm"
          aria-label={`Remove ${p.name} from recent`}
          title="Remove from recent"
          // Keep the click and Enter from also opening the profile.
          onClick={(e) => {
            e.stopPropagation();
            onRemove(p.id);
          }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <PixelSprite name="close" size={12} />
        </button>
      )}
    </Command.Item>
  );
});

export default function SearchDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  // asked again on opening if the last try failed
  const { data: index, isError: failed } = useSearchIndex(open);
  const [query, setQuery] = useState("");
  /** the part of the list that is drawn */
  const [drawn, setDrawn] = useState(START);
  const recent = useDevice((s) => s.recent);
  const me = useMe();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Every key starts the list over: the first few people, from the top. cmdk selects the first one, but on the way it
  // scrolls to whoever was selected before the key, so the new list is drawn at once and the scroll to the top comes last.
  const search = (text: string) => {
    flushSync(() => {
      setQuery(text);
      setDrawn(START);
    });
    list.current?.scrollTo(0, 0);
  };
  useEffect(() => {
    if (open) return;
    setQuery("");
    setDrawn(START);
  }, [open]);

  const pick = useCallback(
    ({ id, photo }: SearchEntry) => {
      pushRecent(id);
      setOpen(false);
      // a newer build is live (components/site/freshness.tsx): load the page from it
      // and so does someone who joined since this build: their page isn't a file yet
      if (usePage.getState().outdated || photo !== undefined)
        window.location.assign(asset(`/u/${id}/`));
      else router.push(`/u/${id}`);
    },
    [router, setOpen],
  );
  const forget = (id: string) => {
    dropRecent(id);
    // The button that had focus is gone; hand focus back to the field.
    input.current?.focus();
  };

  const q = useMemo(() => terms(query), [query]);
  const found = useMemo(() => match(index ?? [], q), [index, q]);
  const byId = new Map((index ?? []).map((p) => [p.id, p]));
  const mine = me ? byId.get(me) : undefined;
  const recents = recent
    .filter((id) => id !== me)
    .map((id) => byId.get(id))
    .filter((p): p is SearchEntry => !!p);
  // You and Recent stand above everyone until something is typed
  const above = q.length ? 0 : (mine ? 1 : 0) + recents.length;
  const of = above + found.length;
  /** the last people at least, should a new list be much shorter while the end of the old one is showing */
  const from = Math.min(drawn.from, Math.max(0, found.length - FIRST));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="px-pal-veil" />
        <DialogPrimitive.Content
          className="px-pal"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">
            Find a student
          </DialogPrimitive.Title>
          <Command
            label="Find a student"
            // match.ts finds and sorts; cmdk would need everyone on the page for that
            shouldFilter={false}
            onKeyDown={(e) => {
              // cmdk goes to the first or last row on the page, so the first or last people have to be there
              const { key, metaKey } = e; // ⌘↑ and ⌘↓ on a Mac
              const n = found.length;
              if (key === "Home" || (key === "ArrowUp" && metaKey)) {
                if (from > 0) {
                  flushSync(() => setDrawn(START));
                  list.current?.scrollTo(0, 0);
                }
              } else if (key === "End" || (key === "ArrowDown" && metaKey)) {
                if (drawn.to < n)
                  flushSync(() =>
                    setDrawn({ from: Math.max(0, n - FIRST), to: n }),
                  );
              }
            }}
          >
            <div className="px-pal-in">
              <PixelSprite name="search" size={18} />
              <Command.Input
                ref={input}
                value={query}
                onValueChange={search}
                // Safari's password autofill keys off words like "username" in the
                // placeholder (and ignores autocomplete=off); the wording and these
                // hints keep it and other managers away. cmdk fixes type="text".
                name="student-search"
                placeholder="Name or handle…"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                enterKeyHint="go"
                spellCheck={false}
                data-1p-ignore
                data-lpignore="true"
                data-bwignore
                data-form-type="other"
              />
              <kbd className="esc" aria-hidden>
                esc
              </kbd>
              <DialogPrimitive.Close className="px-pal-cancel">
                Cancel
              </DialogPrimitive.Close>
            </div>
            <Command.List ref={list} className="px-pal-list">
              {!index ? (
                <output className="px-pal-note">
                  {failed
                    ? "Couldn\u2019t load the list. Check your connection and try again."
                    : "Loading everyone\u2026"}
                </output>
              ) : (
                <>
                  <Command.Empty className="px-pal-note">
                    <b>Nobody matches “{query.trim()}”.</b>
                    <br />
                    The board lists TIU students whose GitHub or LeetCode says
                    Techno India University.
                  </Command.Empty>
                  {!q.length && mine && (
                    <Command.Group heading="You">
                      <Row
                        p={mine}
                        q={q}
                        you
                        group="me"
                        nth={1}
                        of={of}
                        onPick={pick}
                      />
                    </Command.Group>
                  )}
                  {!q.length && recents.length > 0 && (
                    <Command.Group heading="Recent">
                      {recents.map((p, i) => (
                        <Row
                          key={p.id}
                          p={p}
                          q={q}
                          you={false}
                          group="recent"
                          nth={above - recents.length + i + 1}
                          of={of}
                          onPick={pick}
                          onRemove={forget}
                        />
                      ))}
                    </Command.Group>
                  )}
                  {found.length > 0 && (
                    <Command.Group
                      heading={
                        <span className="px-pal-h">
                          <span>
                            {q.length ? "People" : "Everyone, by GitHub rank"}
                          </span>
                          {q.length ? (
                            <span aria-live="polite">
                              {found.length} of {index.length}
                            </span>
                          ) : (
                            <span>{index.length}</span>
                          )}
                        </span>
                      }
                    >
                      {from > 0 && (
                        <Room
                          above
                          people={from}
                          onNear={(n) =>
                            setDrawn(({ from, to }) => ({
                              from: Math.max(0, from - n - MORE),
                              to,
                            }))
                          }
                        />
                      )}
                      {found.slice(from, drawn.to).map((p, i) => (
                        <Row
                          key={p.id}
                          p={p}
                          q={q}
                          you={p.id === me}
                          group="all"
                          nth={above + from + i + 1}
                          of={of}
                          onPick={pick}
                        />
                      ))}
                      {drawn.to < found.length && (
                        <Room
                          people={found.length - drawn.to}
                          onNear={(n) =>
                            setDrawn(({ from, to }) => ({
                              from,
                              to: to + n + MORE,
                            }))
                          }
                        />
                      )}
                    </Command.Group>
                  )}
                </>
              )}
            </Command.List>
            <div className="px-pal-foot" aria-hidden>
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> move
              </span>
              <span>
                <kbd>↵</kbd> open profile
              </span>
              <span className="sp" />
              <span>
                <kbd>/</kbd> opens this from anywhere
              </span>
            </div>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

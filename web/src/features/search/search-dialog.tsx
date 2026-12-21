"use client";

import { Command, useCommandState } from "cmdk";
import { useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { useMe } from "@/hooks/use-me";
import { asset } from "@/lib/base";
import { LEVEL_LABEL } from "@/lib/levels";
import type { SearchEntry } from "@/lib/types";

let cache: Promise<SearchEntry[]> | null = null;
export const loadIndex = () =>
  (cache ??= fetch(asset("/search-index.json")).then((r) =>
    r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
  ));

// The last few profiles opened from search, kept only in this browser.
const RECENT = "standings:recent";
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function pushRecent(id: string) {
  try {
    const next = [id, ...readRecent().filter((x) => x !== id)].slice(0, 4);
    localStorage.setItem(RECENT, JSON.stringify(next));
  } catch {}
}
function dropRecent(id: string): string[] {
  const next = readRecent().filter((x) => x !== id);
  try {
    localStorage.setItem(RECENT, JSON.stringify(next));
  } catch {}
  return next;
}

const terms = (q: string) =>
  q.toLowerCase().trim().split(/\s+/).filter(Boolean);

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

function Count({ total }: { total: number }) {
  const n = useCommandState((s) => s.filtered.count);
  return (
    <span aria-live="polite">
      {n} of {total}
    </span>
  );
}

function Row({
  p,
  q,
  you,
  group,
  onPick,
  onRemove,
}: {
  p: SearchEntry;
  q: string[];
  you: boolean;
  group: string;
  onPick: (id: string) => void;
  /** Recent rows only: forget this person from the recent list. */
  onRemove?: (id: string) => void;
}) {
  const handle = p.github ?? p.leetcode ?? "";
  const meta = [
    p.year ? `${p.year} year` : null,
    p.graduate ? "Graduate" : p.level ? LEVEL_LABEL[p.level] : null,
  ].filter(Boolean);
  return (
    <Command.Item
      value={`${group}:${p.id}`}
      keywords={[p.name, p.github ?? "", p.leetcode ?? ""]}
      onSelect={() => onPick(p.id)}
      className="px-pal-row"
      data-you={you || undefined}
      data-recent={onRemove ? true : undefined}
    >
      <Avatar id={p.id} name={p.name} has={p.avatar} size={32} />
      <span className="who">
        <span className="nm">
          <Hi text={p.name} q={q} />
          {you && <span className="you">You</span>}
        </span>
        <span className="sub" translate="no">
          @<Hi text={handle} q={q} />
          {meta.map((m) => (
            <Fragment key={m}> · {m}</Fragment>
          ))}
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
        {p.bq != null && !p.graduate && (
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
          <PixelSprite name="close" size={14} />
        </button>
      )}
    </Command.Item>
  );
}

export default function SearchDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const [index, setIndex] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const me = useMe();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setRecent(readRecent());
    if (index) return;
    setFailed(false);
    loadIndex().then(setIndex, () => {
      cache = null;
      setFailed(true);
    });
  }, [open, index]);

  const pick = (id: string) => {
    pushRecent(id);
    setOpen(false);
    router.push(`/u/${id}`);
  };
  const forget = (id: string) => {
    setRecent(dropRecent(id));
    // The button that had focus is gone; hand focus back to the field.
    input.current?.focus();
  };

  const q = terms(query);
  const byId = new Map((index ?? []).map((p) => [p.id, p]));
  const mine = me ? byId.get(me) : undefined;
  const recents = recent
    .filter((id) => id !== me)
    .map((id) => byId.get(id))
    .filter((p): p is SearchEntry => !!p);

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
            filter={(_, search, keywords) => {
              const v = (keywords ?? []).join(" ").toLowerCase();
              const t = terms(search);
              if (!t.every((w) => v.includes(w))) return 0;
              return (keywords ?? []).some((k) =>
                k.toLowerCase().startsWith(t[0] ?? ""),
              )
                ? 1
                : 0.6;
            }}
          >
            <div className="px-pal-in">
              <PixelSprite name="search" size={18} />
              <Command.Input
                ref={input}
                value={query}
                onValueChange={setQuery}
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
            <Command.List className="px-pal-list">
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
                      <Row p={mine} q={q} you group="me" onPick={pick} />
                    </Command.Group>
                  )}
                  {!q.length && recents.length > 0 && (
                    <Command.Group heading="Recent">
                      {recents.map((p) => (
                        <Row
                          key={p.id}
                          p={p}
                          q={q}
                          you={false}
                          group="recent"
                          onPick={pick}
                          onRemove={forget}
                        />
                      ))}
                    </Command.Group>
                  )}
                  <Command.Group
                    heading={
                      <span className="px-pal-h">
                        <span>
                          {q.length ? "People" : "Everyone, by GitHub rank"}
                        </span>
                        {q.length ? (
                          <Count total={index.length} />
                        ) : (
                          <span>{index.length}</span>
                        )}
                      </span>
                    }
                  >
                    {index.map((p) => (
                      <Row
                        key={p.id}
                        p={p}
                        q={q}
                        you={p.id === me}
                        group="all"
                        onPick={pick}
                      />
                    ))}
                  </Command.Group>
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

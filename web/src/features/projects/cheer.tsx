"use client";

import { NOTES, type Note, type Talk } from "@pipeline/talk";
import Link from "next/link";
import { useState } from "react";
import type { PART_ANIM } from "@/components/pixel/anim-parts";
import { PartMark } from "@/components/pixel/part-mark";
import { Avatar } from "@/components/site/avatar";
import { useSessionId } from "@/hooks/use-session";
import { displayName, nf, plural } from "@/lib/format";
import { CheerButton, CheerCount, Heart } from "./cheer-button";
import { askToConnect, useCheer, useTalk, useTileCheer } from "./use-talk";
import "./talk.css";

/** Each thing people say, with a thing you know it by. */
export const NOTE_PART: Record<Note, keyof typeof PART_ANIM> = {
  useful: "wrench",
  design: "palette",
  idea: "bulb",
  help: "hand",
};
type On = { repo: string; name: string; talk: Talk };

/** The heart beside a project's own buttons. */
export function Cheer({ repo, name, talk: first }: On) {
  const talk = useTalk(repo, first);
  const session = useSessionId();
  const { mutate } = useCheer(repo);
  if (talk.you?.crew) return <CheerCount count={talk.cheers} />;
  return (
    <CheerButton
      project={name}
      count={talk.cheers}
      on={!!talk.you?.cheered}
      onPress={(on) => {
        if (session) mutate({ on, note: null });
        else askToConnect("cheer");
        return !!session;
      }}
    />
  );
}

/**
 * Once you cheer, you can say why: one of four, and pressing it again takes it back. The icon plays its motion when pointed at
 * and again, with a hop, when picked.
 */
export function CheerWhy({ repo, talk: first }: Omit<On, "name">) {
  const { you } = useTalk(repo, first);
  const { mutate } = useCheer(repo);
  /** each press plays afresh */
  const [plays, setPlays] = useState(0);
  if (!you?.cheered || you.crew) return null;
  return (
    <fieldset className="px-why">
      <legend>What did you like?</legend>
      {(Object.keys(NOTES) as Note[]).map((k) => {
        const chosen = you.note === k;
        return (
          <button
            key={k}
            type="button"
            aria-pressed={chosen}
            onClick={() => {
              if (!chosen) setPlays((n) => n + 1);
              mutate({ on: true, note: chosen ? null : k });
            }}
          >
            <span
              className="ic"
              key={chosen ? plays : 0}
              data-play={(chosen && plays > 0) || undefined}
            >
              <PartMark part={NOTE_PART[k]} size={18} />
            </span>
            {NOTES[k]}
          </button>
        );
      })}
    </fieldset>
  );
}

/** How many cheered, what they liked, and who they are. */
export function CheerCard({ repo, talk: first }: Omit<On, "name">) {
  const { cheers, notes } = useTalk(repo, first);
  if (!cheers || !notes.length) return null;
  return (
    <section className="px-rcard">
      <h2>{plural(cheers, "cheer")}</h2>
      <ul className="px-cheers">
        {notes.map(({ note, n, who }) => (
          <li key={note} className="px-anim-host">
            {note === "none" ? (
              <span className="h">
                <Heart />
              </span>
            ) : (
              <PartMark part={NOTE_PART[note]} size={18} />
            )}
            <span className="t">
              {note === "none" ? "Cheered" : NOTES[note]}
            </span>
            <b>{nf.format(n)}</b>
            <div className="f">
              {who.map((p) => (
                <Link
                  key={p.id}
                  href={`/u/${p.id}`}
                  title={displayName(p.name)}
                  aria-label={displayName(p.name)}
                >
                  <Avatar id={p.id} name={p.name} has={p.avatar} size={24} />
                </Link>
              ))}
              {n > who.length && <small>+{nf.format(n - who.length)}</small>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The heart on a project in the gallery. */
export function TileCheer({
  repo,
  name,
  count,
  by,
}: {
  repo: string;
  name: string;
  count: number;
  /** whose it is: they see the number and nothing to press */
  by: string;
}) {
  const { on, total, mutate, session } = useTileCheer(repo, count);
  return (
    <div className="heart">
      {session === by ? (
        <CheerCount count={total} />
      ) : (
        <CheerButton
          project={name}
          count={total}
          on={on}
          onPress={(next) => {
            if (session) mutate(next);
            else askToConnect("cheer");
            return !!session;
          }}
        />
      )}
    </div>
  );
}

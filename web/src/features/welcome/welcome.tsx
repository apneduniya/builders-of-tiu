"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { LevelEmblem } from "@/components/pixel/emblem";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import type { Me } from "@/features/claim/client";
import { CONNECT } from "@/features/claim/connect";
import { ShareButton } from "@/features/profile/share-button";
import { displayName } from "@/lib/format";
import { LEVEL_NAME } from "@/lib/levels";
import { meQuery, searchQuery } from "@/lib/query";
import type { SearchEntry } from "@/lib/types";
import { confetti } from "./confetti";
import { Stage } from "./stage";
import "./welcome.css";

/** When the photo touches the plinth. The colour, the tick, the cat and the confetti all belong to this moment. */
const LANDS = 460;

const nth = (n: number) => {
  const t = n % 100;
  const end =
    t > 10 && t < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
};

/** Straight after someone makes a profile theirs: their photo goes up on the podium's brick. */
export function Welcome() {
  const { data: me, isPending, refetch } = useQuery(meQuery);
  const index = useQuery(searchQuery);
  if (isPending || (me && index.isPending))
    return (
      <output className="px-wl px-wl-wait">Getting your spot ready</output>
    );
  if (!me)
    return (
      <section className="px-wl">
        <h1>
          {me === null ? "Connect GitHub first" : "We couldn't load this"}
        </h1>
        <p className="lead">
          {me === null
            ? "This page is for people who have claimed their profile."
            : "Your profile is safe. Check your connection and try again."}
        </p>
        <div className="px-wl-do">
          {me === null ? (
            <a href={CONNECT} className="px-btn dark">
              <PixelSprite name="github" size={18} />
              Connect GitHub
            </a>
          ) : (
            <button type="button" className="px-btn" onClick={() => refetch()}>
              Try again
            </button>
          )}
        </div>
      </section>
    );
  return (
    <Honour me={me} person={index.data?.find((p) => p.id === me.personId)} />
  );
}

function Honour({ me, person }: { me: Me; person?: SearchEntry }) {
  const photo = useRef<HTMLButtonElement>(null);
  const name = person ? displayName(person.name) : me.login;
  const burst = () => {
    const r = photo.current?.getBoundingClientRect();
    if (r) return confetti(r.left + r.width / 2, r.top + r.height / 2);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the photo lands
  useEffect(() => {
    let stop: (() => void) | undefined;
    const t = setTimeout(() => {
      stop = burst();
    }, LANDS);
    return () => {
      clearTimeout(t);
      stop?.();
    };
  }, []);

  return (
    <section
      className="px-wl"
      style={{ "--lands": `${LANDS}ms` } as React.CSSProperties}
    >
      <div className="px-wl-stage">
        <Stage landsAt={LANDS} />
        <button
          ref={photo}
          type="button"
          className="px-wl-photo"
          aria-label="Throw the confetti again"
          onClick={burst}
        >
          <Avatar
            id={me.personId}
            name={name}
            has={!!person?.avatar}
            size={96}
            className="px-pav"
            priority
          />
          <span className="tick">
            <ClaimedTick size={36} />
          </span>
        </button>
      </div>
      <p className="px-wl-plate">
        <span>{name}</span>
        {me.number && (
          <b>
            <span className="px-sr">builder number </span>
            <span aria-hidden>No. </span>
            {me.number}
          </b>
        )}
      </p>
      <h1>{person ? "It's official." : "You're on the board."}</h1>
      <p className="lead">
        {me.number
          ? `You're the ${nth(me.number)} student to claim your place at TIU. That number is yours to keep.`
          : "You've claimed your place at TIU."}
      </p>
      <ul className="px-wl-got" aria-label="What you unlocked">
        <li>
          <span className="ic">
            <ClaimedTick size={24} />
          </span>
          <b>The blue tick</b>
          <small>Beside your name, everywhere on the site</small>
        </li>
        <li>
          <span className="ic">
            {person?.level ? (
              <LevelEmblem level={person.level} size={32} />
            ) : (
              <PixelSprite name="users" size={24} />
            )}
          </span>
          <b>{person?.level ? LEVEL_NAME[person.level] : "Your level"}</b>
          <small>
            {person?.level
              ? person.level === "top"
                ? "Your level, and there is none higher"
                : "Your level. It rises with what you ship"
              : "We're reading your public work now"}
          </small>
        </li>
        <li>
          <span className="ic">
            <PixelSprite name="zap" size={24} />
          </span>
          <b>A shout-out</b>
          <small>You're in the activity feed within about an hour</small>
        </li>
      </ul>
      <div className="px-wl-do">
        {person ? (
          <Link href={`/u/${me.personId}`} className="px-btn dark">
            See my profile
          </Link>
        ) : (
          <Link href="/me" className="px-btn dark">
            Set up my profile
          </Link>
        )}
        <ShareButton
          title="Builders of TIU"
          text={
            me.number
              ? `I'm builder no. ${me.number} on Builders of TIU`
              : "I'm on Builders of TIU"
          }
          path={person ? `/u/${me.personId}/` : "/"}
        />
      </div>
      {!person && (
        <p className="px-wl-note">
          Your profile page goes live within about an hour.
        </p>
      )}
    </section>
  );
}

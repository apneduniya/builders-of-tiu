"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useSessionId } from "@/hooks/use-session";
import { asset } from "@/lib/base";
import { meQuery, personQuery } from "@/lib/query";
import { CONNECT } from "./connect";
import { useLogOut } from "./use-log-out";
import "./account.css";

/** The header's account control: "Connect GitHub", or who is signed in, in the same box, opening their choices. */
export function Account() {
  const me = useSessionId();
  if (me) return <AccountMenu key={me} id={me} />;
  return (
    <a href={CONNECT} className="px-connect" aria-label="Connect GitHub">
      <PixelMark name="github" size={18} />
      <span className="lg">Connect GitHub</span>
    </a>
  );
}

function AccountMenu({ id }: { id: string }) {
  const { open, setOpen, button, panel, panelId } =
    useDisclosure<HTMLDivElement>();
  const listed = useQuery(personQuery(id));
  const person = listed.data;
  // someone who joined minutes ago isn't on the published site yet: their own settings know their GitHub name
  const own = useQuery({
    ...meQuery,
    enabled: listed.isError || (listed.isSuccess && !person),
  });
  const mine = own.data?.instant;
  const instant = person || mine === "waiting" ? null : mine;
  const login = person?.github ?? own.data?.login ?? null;
  const name = person?.name ?? instant?.name ?? (login && `@${login}`);
  const [first, ...rest] = (name ?? "").split(" ");
  const out = useLogOut();

  const who = name ? (
    <>
      <b>
        {first}
        {/* the plate has room for a first name; the panel under it has the whole one */}
        {rest.length > 0 && <span className="rest"> {rest.join(" ")}</span>}
      </b>
      {(person || instant) && login && <small>@{login}</small>}
    </>
  ) : listed.isPending || own.isFetching ? (
    // the two lines' own places, so nothing moves when they arrive
    <span className="wait" aria-hidden />
  ) : (
    <b>Your account</b>
  );

  return (
    <>
      <button
        ref={button}
        type="button"
        className="px-me"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <Photo id={id} has={person?.avatar} src={instant?.photo} />
        <span className="who">{who}</span>
        <span className="px-sr">Account menu</span>
        <PixelSprite name="chevron" size={12} className="chev" />
      </button>
      <div ref={panel} id={panelId} className="px-acct" hidden={!open}>
        <p className="who">{who}</p>
        {/* published, or worked out as they joined (just-joined.tsx): a full load, since that page isn't a file yet */}
        {instant && (
          <a href={`/u/${id}/`} className="it">
            <PixelSprite name="user" size={18} />
            View profile
          </a>
        )}
        {!instant && (person || !listed.isSuccess) && (
          <Link href={`/u/${id}`} className="it" onClick={() => setOpen(false)}>
            <PixelSprite name="user" size={18} />
            View profile
          </Link>
        )}
        <Link href="/me" className="it" onClick={() => setOpen(false)}>
          <PixelSprite name="pencil" size={18} />
          Manage profile
        </Link>
        <button
          type="button"
          className="it"
          disabled={out.isPending}
          onClick={() => out.mutate()}
        >
          <PixelSprite name="logout" size={18} />
          {out.isPending ? "Logging out…" : "Log out"}
        </button>
        {out.isError && (
          <p role="alert" className="err">
            You&apos;re still logged in. {out.error.message}
          </p>
        )}
      </div>
    </>
  );
}

/** Their photo, asked for before we know there is one; without it, the pixel face the board draws for them. */
function Photo({
  id,
  has,
  src,
}: {
  id: string;
  has: boolean | undefined;
  src?: string | null;
}) {
  const [broken, setBroken] = useState(false);
  if (!src && (has === false || broken))
    return (
      <Avatar id={id} name="" has={false} size={40} className="rounded-none" />
    );
  return (
    // biome-ignore lint/performance/noImgElement: static export, pre-sized WebP
    <img
      src={src ?? asset(`/avatars/${id}-96.webp`)}
      alt=""
      width={40}
      height={40}
      onError={() => setBroken(true)}
    />
  );
}

"use client";

import {
  countOf,
  isGone,
  NOTES,
  type Said,
  type Talk,
  type Thread,
} from "@pipeline/talk";
import { useMutation } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { PartMark } from "@/components/pixel/part-mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { notify } from "@/components/site/notice";
import { call } from "@/features/claim/client";
import { useSessionId } from "@/hooks/use-session";
import { displayName } from "@/lib/format";
import { NOTE_PART } from "./cheer";
import { askToConnect, connect, useHeard, useTalk } from "./use-talk";

// its checks weigh more than the rest of the page's script, and most visitors only read
const CommentForm = dynamic(
  () => import("./comment-form").then((m) => m.CommentForm),
  {
    ssr: false,
    loading: () => <div className="px-write" style={{ height: 112 }} />,
  },
);

const date = (year?: "numeric") =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year,
    // the same words on the server and in every browser, wherever it is
    timeZone: "Asia/Kolkata",
  });
const recent = date();
const old = date("numeric");
/** The year only once the day alone could mean two of them. */
const day = (at: number) =>
  (Date.now() - at < 300 * 86_400_000 ? recent : old).format(at);

/** What people say about a project. Anyone reads, whoever is connected writes, and answers go one level deep. */
export function Comments({
  repo,
  maker,
  talk: first,
}: {
  repo: string;
  /** the id of whose project it is */
  maker: string;
  talk: Talk;
}) {
  const talk = useTalk(repo, first);
  const session = useSessionId();
  /** the thread being answered */
  const [answering, setAnswering] = useState<string | null>(null);
  const n = countOf(talk);
  const one = (it: Said, thread: Thread) => (
    <One
      key={it.id}
      it={it}
      repo={repo}
      maker={maker}
      small={it.id !== thread.id}
      you={talk.you}
      onReply={() =>
        session ? setAnswering(thread.id) : askToConnect("reply")
      }
    >
      {it.id === thread.id && under(thread)}
    </One>
  );
  const under = (t: Thread) => (
    <>
      {t.replies.length > 0 && (
        <ul className="r">{t.replies.map((r) => one(r, t))}</ul>
      )}
      {answering === t.id && session && (
        <CommentForm
          repo={repo}
          parent={t.id}
          onDone={() => setAnswering(null)}
        />
      )}
    </>
  );
  return (
    <section className="px-sec px-talk" aria-labelledby="talk-title">
      <h2 id="talk-title">
        Comments
        {n > 0 && <span>{n}</span>}
      </h2>
      {session ? (
        <CommentForm repo={repo} you={session} />
      ) : (
        <div className="px-ask">
          <p>Ask something, or say what would make it better.</p>
          <button type="button" className="px-btn dark" onClick={connect}>
            <PixelSprite name="github" size={18} />
            Connect GitHub to comment
          </button>
        </div>
      )}
      {talk.threads.length > 0 && (
        <ul className="px-said">
          {talk.threads.map((t) =>
            isGone(t) ? (
              <li key={t.id}>
                <span />
                <div className="min-w-0">
                  <p className="x gone">This comment was deleted.</p>
                  {under(t)}
                </div>
              </li>
            ) : (
              one(t, t)
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function One({
  it,
  repo,
  maker,
  small,
  you,
  onReply,
  children,
}: {
  it: Said;
  repo: string;
  maker: string;
  small: boolean;
  you: Talk["you"];
  onReply: () => void;
  children?: React.ReactNode;
}) {
  const heard = useHeard(repo);
  const [sure, setSure] = useState(false);
  const failed = (e: Error) =>
    notify({ id: it.id, tone: "error", title: "Not done", text: e.message });
  const remove = useMutation({
    mutationFn: () =>
      call<Talk>(`/api/comments?id=${it.id}`, { method: "DELETE" }),
    onSuccess: heard,
    onError: failed,
  });
  const report = useMutation({
    mutationFn: () =>
      call("/api/comments", {
        method: "PATCH",
        body: JSON.stringify({ id: it.id }),
      }),
    onSuccess: () =>
      notify({
        id: it.id,
        tone: "ok",
        title: "Reported",
        text: "Thanks. We'll look at it.",
      }),
    onError: failed,
  });
  const mine = you?.id === it.by.id;
  const name = displayName(it.by.name);
  return (
    <li>
      <Avatar
        id={it.by.id}
        name={it.by.name}
        has={it.by.avatar}
        size={small ? 28 : 40}
      />
      <div className="min-w-0">
        <div className="n">
          <Link href={`/u/${it.by.id}`}>{name}</Link>
          <NameMarks claimed level={it.by.level} />
          {it.by.id === maker && <span className="maker">Maker</span>}
          <time dateTime={it.at}>{day(Date.parse(it.at))}</time>
        </div>
        <p className="x">{it.text}</p>
        <div className="a">
          {it.note && (
            <span className="note px-anim-host">
              <PartMark part={NOTE_PART[it.note]} size={18} />
              {NOTES[it.note]}
            </span>
          )}
          {sure ? (
            <>
              <button
                type="button"
                className="no"
                onClick={() => !remove.isPending && remove.mutate()}
              >
                {remove.isPending ? "Deleting…" : "Yes, delete it"}
              </button>
              <button type="button" onClick={() => setSure(false)}>
                Keep it
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onReply}>
                Reply<span className="px-sr"> to {name}</span>
              </button>
              {(mine || you?.maker) && (
                <button type="button" onClick={() => setSure(true)}>
                  Delete<span className="px-sr"> the comment by {name}</span>
                </button>
              )}
              {you && !mine && !report.isSuccess && (
                <button
                  type="button"
                  onClick={() => !report.isPending && report.mutate()}
                >
                  Report<span className="px-sr"> the comment by {name}</span>
                </button>
              )}
            </>
          )}
        </div>
        {children}
      </div>
    </li>
  );
}

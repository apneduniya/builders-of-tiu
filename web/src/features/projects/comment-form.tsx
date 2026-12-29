"use client";

import { LONGEST, type Talk } from "@pipeline/talk";
import { Text } from "@pipeline/talk-schema";
import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Avatar } from "@/components/site/avatar";
import { ApiError, call } from "@/features/claim/client";
import { searchQuery } from "@/lib/query";
import { syncSession } from "@/lib/store";
import { useHeard } from "./use-talk";

/** Writes a comment, or answers one. It is checked by the API's own rules (pipeline/src/talk-schema.ts) before it is sent. */
export function CommentForm({
  repo,
  you,
  parent,
  onDone,
}: {
  repo: string;
  /** whose photo stands beside it; an answer has none, it is under one already */
  you?: string;
  parent?: string;
  onDone?: () => void;
}) {
  const id = useId();
  const heard = useHeard(repo);
  const [refused, setRefused] = useState("");
  const people = useQuery({ ...searchQuery, enabled: !!you });
  const me = people.data?.find((p) => p.id === you);
  const post = useMutation({
    mutationFn: (text: string) =>
      call<Talk>("/api/comments", {
        method: "POST",
        body: JSON.stringify({ repo, parent: parent ?? null, text }),
      }),
    onSuccess: (talk) => {
      form.reset();
      heard(talk);
      onDone?.();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401) syncSession();
      setRefused(e.message);
    },
  });
  const form = useForm({
    defaultValues: { text: "" },
    // nothing is said while they write their first words; after a refusal, as they put it right
    validationLogic: revalidateLogic({
      mode: "submit",
      modeAfterSubmission: "change",
    }),
    validators: {
      onDynamic: ({ value }) => {
        const r = Text.safeParse(value.text);
        return r.success
          ? undefined
          : { fields: { text: r.error.issues[0]!.message } };
      },
    },
    onSubmit: ({ value }) => {
      if (!post.isPending) post.mutate(value.text);
    },
    onSubmitInvalid: () => document.getElementById(id)?.focus(),
  });
  return (
    <form
      noValidate
      className="px-write"
      style={you ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      {you && <Avatar id={you} name="" has={me?.avatar ?? false} size={40} />}
      <form.Field name="text">
        {(f) => {
          const used = f.state.value.trim().length;
          const wrong = refused || String(f.state.meta.errors[0] ?? "");
          return (
            <div className="min-w-0">
              <div className="box">
                <textarea
                  id={id}
                  rows={parent ? 1 : 2}
                  // biome-ignore lint/a11y/noAutofocus: they pressed Reply to write here
                  autoFocus={!!parent}
                  aria-label={parent ? "Your reply" : "Your comment"}
                  placeholder={
                    parent
                      ? "Write a reply"
                      : "Ask something, or say what would make it better"
                  }
                  value={f.state.value}
                  onBlur={f.handleBlur}
                  onChange={(e) => {
                    setRefused("");
                    f.handleChange(e.target.value);
                  }}
                  aria-invalid={!!wrong || undefined}
                  aria-describedby={wrong ? `${id}-bad` : undefined}
                />
                <div className="ft">
                  <small data-over={used > LONGEST || undefined}>
                    {used} of {LONGEST}
                  </small>
                  {onDone && (
                    <button type="button" className="px-btn" onClick={onDone}>
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-btn dark"
                    aria-disabled={post.isPending}
                  >
                    {post.isPending ? "Posting…" : parent ? "Reply" : "Post"}
                  </button>
                </div>
              </div>
              {wrong && (
                <p className="bad" id={`${id}-bad`} role="alert">
                  {wrong}
                </p>
              )}
            </div>
          );
        }}
      </form.Field>
    </form>
  );
}

"use client";

import { Check, Copy, LoaderCircle } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { api, type Me } from "./client";
import { inputClass } from "./parts";

type Msg = { tone: "error" | "info" | "ok"; text: string } | null;

// Spec dialog 5A: prove a LeetCode account is yours with a one-time code in its summary.
export function LeetCodeDialog({
  me,
  onChange,
}: {
  me: Me;
  onChange: (patch: Partial<Me>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState(me.challenge?.handle ?? "");
  const ch = me.challenge;
  const [busy, setBusy] = useState<"code" | "check" | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [copied, setCopied] = useState(false);

  const getCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("code");
    setMsg(null);
    const r = await api<NonNullable<Me["challenge"]>>(
      "/api/me/leetcode/challenge",
      { method: "POST", body: JSON.stringify({ handle }) },
    ).catch(() => null);
    setBusy(null);
    if (r?.ok) {
      onChange({ challenge: r.data });
    } else
      setMsg({
        tone: "error",
        text: r?.data.message ?? "You look offline. Try again.",
      });
  };
  const check = async () => {
    setBusy("check");
    setMsg(null);
    const r = await api<{
      status?: string;
      leetcode?: string;
      leetcodeVerifiedAt?: string;
    }>("/api/me/leetcode/verify", { method: "POST" }).catch(() => null);
    setBusy(null);
    if (r?.ok && r.data.status === "verified") {
      onChange({
        leetcode: r.data.leetcode!,
        leetcodeVerifiedAt: r.data.leetcodeVerifiedAt!,
        challenge: null,
      });
      setMsg({
        tone: "ok",
        text: "Linked. You can delete the code from your LeetCode summary now.",
      });
      setTimeout(() => setOpen(false), 1400);
    } else if (r?.status === 202) {
      onChange({ challenge: ch ? { ...ch, queued: true } : null });
      setMsg({
        tone: "info",
        text: r.data.message ?? "We'll check within the hour.",
      });
    } else {
      if (r?.status === 410) onChange({ challenge: null });
      setMsg({
        tone: "error",
        text: r?.data.message ?? "You look offline. Try again.",
      });
    }
  };
  const copy = async () => {
    if (!ch) return;
    try {
      await navigator.clipboard.writeText(ch.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setMsg({
        tone: "error",
        text: "Couldn't copy. Select the code and copy it.",
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setMsg(null);
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="px-btn"
          aria-label={me.challenge?.queued ? "Check status" : "Link LeetCode"}
        >
          {me.challenge?.queued ? "Check" : "Link"}
        </button>
      </DialogTrigger>
      <DialogContent className="px-dlg gap-0 p-0 sm:max-w-[520px]">
        <div className="p-6">
          <DialogTitle className="px-dlg-t">Link your LeetCode</DialogTitle>
          <DialogDescription className="mt-2 text-[15px] text-muted-foreground">
            Put a one-time code in your LeetCode summary, then check. You can
            delete it straight after.
          </DialogDescription>
          <ol className="mt-5 grid gap-4 text-[15px]">
            <Step n={1}>
              <form onSubmit={getCode}>
                <label htmlFor="lc-handle" className="text-foreground">
                  Your LeetCode username
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="lc-handle"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="your-username"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    className="px-btn shrink-0"
                    disabled={busy !== null}
                  >
                    {busy === "code" && (
                      <LoaderCircle
                        size={16}
                        className="animate-spin motion-reduce:animate-none"
                        aria-hidden
                      />
                    )}
                    {ch ? "New code" : "Get code"}
                  </button>
                </div>
              </form>
            </Step>
            <Step n={2} dim={!ch}>
              Paste this into{" "}
              <b className="font-medium">Edit profile → Summary</b> on LeetCode
              {ch && (
                <div className="mt-2 flex items-center gap-2.5 rounded-[12px] border border-dashed border-line-2 py-2 pr-2 pl-3.5">
                  <code className="font-mono text-lg tracking-[0.06em]">
                    {ch.code}
                  </code>
                  <button
                    type="button"
                    onClick={copy}
                    className="px-chip ml-auto"
                  >
                    {copied ? (
                      <Check size={15} aria-hidden />
                    ) : (
                      <Copy size={15} aria-hidden />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
            </Step>
            <Step n={3} dim={!ch}>
              Come back and check. The code expires in 30 minutes.
            </Step>
          </ol>
          {msg && (
            <p
              role={msg.tone === "error" ? "alert" : "status"}
              className={cn(
                "mt-4 text-[14.5px]",
                msg.tone === "error"
                  ? "text-destructive"
                  : msg.tone === "ok"
                    ? "text-up"
                    : "text-muted-foreground",
              )}
            >
              {msg.text}
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 px-6 pb-6 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="px-btn"
            onClick={() => setOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="px-btn dark"
            onClick={check}
            disabled={!ch || busy !== null}
          >
            {busy === "check" && (
              <LoaderCircle
                size={16}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden
              />
            )}
            Check my summary
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Step({
  n,
  dim,
  children,
}: {
  n: number;
  dim?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "grid grid-cols-[22px_1fr] gap-3 leading-normal",
        dim && "text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className="mt-px grid size-[22px] place-items-center rounded-full border border-line-2 font-mono text-[12px] font-medium"
      >
        {n}
      </span>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

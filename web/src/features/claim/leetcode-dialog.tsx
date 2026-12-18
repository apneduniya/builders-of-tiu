"use client";

import { Check, Copy, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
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
  onChange: (m: Me) => void;
}) {
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState(me.challenge?.handle ?? "");
  const [ch, setCh] = useState(me.challenge);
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
      setCh(r.data);
      onChange({ ...me, challenge: r.data });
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
        ...me,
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
      onChange({ ...me, challenge: ch ? { ...ch, queued: true } : null });
      setMsg({
        tone: "info",
        text: r.data.message ?? "We'll check within the hour.",
      });
    } else {
      if (r?.status === 410) setCh(null);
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
        <Button variant="outline" size="sm">
          {me.challenge?.queued ? "Check status" : "Link LeetCode"}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[520px]">
        <div className="p-6">
          <DialogTitle className="text-lg font-semibold tracking-[-0.025em]">
            Link your LeetCode
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm text-muted-foreground">
            Put a one-time code in your LeetCode summary, then check. You can
            delete it straight after.
          </DialogDescription>
          <ol className="mt-5 grid gap-4 text-sm">
            <Step n={1}>
              <form onSubmit={getCode}>
                <label htmlFor="lc-handle">Your LeetCode username</label>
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
                  <Button
                    type="submit"
                    variant="outline"
                    className="h-9 rounded-xl"
                    disabled={busy !== null}
                  >
                    {busy === "code" && (
                      <LoaderCircle
                        className="animate-spin motion-reduce:animate-none"
                        aria-hidden
                      />
                    )}
                    {ch ? "New code" : "Get code"}
                  </Button>
                </div>
              </form>
            </Step>
            <Step n={2} dim={!ch}>
              Paste this into{" "}
              <b className="font-medium">Edit profile → Summary</b> on LeetCode
              {ch && (
                <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-dashed border-line-2 bg-background px-3 py-2.5">
                  <code className="font-mono text-lg tracking-[0.06em]">
                    {ch.code}
                  </code>
                  <button
                    type="button"
                    onClick={copy}
                    className="ml-auto flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {copied ? (
                      <Check size={13} aria-hidden />
                    ) : (
                      <Copy size={13} aria-hidden />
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
                "mt-4 text-sm",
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
        <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/45 px-6 py-3.5 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            className="h-9 rounded-xl"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            className="h-9 rounded-xl"
            onClick={check}
            disabled={!ch || busy !== null}
          >
            {busy === "check" && (
              <LoaderCircle
                className="animate-spin motion-reduce:animate-none"
                aria-hidden
              />
            )}
            Check my summary
          </Button>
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
        "grid grid-cols-[22px_1fr] gap-2.5 leading-normal",
        dim && "text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className="mt-px grid size-5 place-items-center rounded-full border border-line-2 font-mono text-[11px] font-medium"
      >
        {n}
      </span>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

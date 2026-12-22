"use client";

import { Check, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Github } from "reicon-react";
import { classOptions, DEPARTMENTS } from "@/lib/claims";
import {
  checkboxClass,
  fieldLabel,
  primaryButton,
  Select,
  secondaryButton,
} from "./parts";

type State =
  | { kind: "loading" }
  | { kind: "expired" }
  | { kind: "form"; login: string }
  | { kind: "sent"; login: string };

// Spec screen 3C: signed in with GitHub, not on the board yet.
export function JoinForm() {
  const [s, setS] = useState<State>({ kind: "loading" });
  const [err, setErr] = useState<{ field?: string; message: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/join", { credentials: "same-origin" })
      .then(async (r) =>
        r.ok
          ? ((await r.json()) as { login: string; status: string | null })
          : null,
      )
      .then((d) =>
        setS(
          !d
            ? { kind: "expired" }
            : d.status === "pending" || d.status === "approved"
              ? { kind: "sent", login: d.login }
              : { kind: "form", login: d.login },
        ),
      )
      .catch(() => setS({ kind: "expired" }));
  }, []);

  if (s.kind === "loading")
    return (
      <output className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle
          size={16}
          className="animate-spin motion-reduce:animate-none"
          aria-hidden
        />{" "}
        Checking it's you
      </output>
    );
  if (s.kind === "expired")
    return (
      <div>
        <h1 className="font-heading text-[1.4375rem] leading-[1.15] font-semibold tracking-[-0.03em]">
          Sign in again
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          To ask to be added, sign in with GitHub first. Find yourself on the
          board and press Claim profile, or sign in here.
        </p>
        <form action="/api/auth/start" method="get" className="mt-6">
          <input type="hidden" name="mode" value="signin" />
          <button type="submit" className={primaryButton}>
            <Github size={16} aria-hidden /> Sign in with GitHub
          </button>
        </form>
      </div>
    );
  if (s.kind === "sent")
    return (
      <div>
        <span className="mb-4 grid size-10 place-items-center rounded-lg bg-muted">
          <Check size={18} aria-hidden />
        </span>
        <h1 className="font-heading text-[1.4375rem] leading-[1.15] font-semibold tracking-[-0.03em]">
          We'll check and add you
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          @{s.login} is on the list. It usually takes a few days. Once you're on
          the board, claim your profile to manage it.
        </p>
        <Link href="/" className={`${secondaryButton} mt-6 w-auto`}>
          Back to the board
        </Link>
      </div>
    );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/join", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classOf: Number(f.get("classOf")),
          dept: f.get("dept"),
          tiu: f.get("tiu") === "on",
          adult: f.get("adult") === "on",
        }),
      });
      const d = (await r.json().catch(() => ({}))) as {
        field?: string;
        message?: string;
      };
      if (r.ok) setS({ kind: "sent", login: s.login });
      else if (r.status === 401) setS({ kind: "expired" });
      else
        setErr({
          field: d.field,
          message: d.message ?? "That didn't work. Try again.",
        });
    } catch {
      setErr({ message: "You look offline. Try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="font-heading text-[1.4375rem] leading-[1.15] font-semibold tracking-[-0.03em]">
        You're not on the board yet
      </h1>
      <p className="mt-2 text-base text-muted-foreground">
        Tell us where you study and we'll check and add you. It usually takes a
        few days.
      </p>
      <p className="mt-5 flex items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm">
        <Github size={16} aria-hidden />@{s.login}
        <span className="ml-auto text-xs text-faint">signed in</span>
      </p>
      <form onSubmit={submit} className="mt-4" noValidate={false}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="join-classOf" className={fieldLabel}>
              Graduating in
            </label>
            <Select
              id="join-classOf"
              name="classOf"
              required
              defaultValue=""
              aria-invalid={err?.field === "classOf"}
            >
              <option value="" disabled>
                Choose
              </option>
              {classOptions().map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="join-dept" className={fieldLabel}>
              Department
            </label>
            <Select
              id="join-dept"
              name="dept"
              required
              defaultValue=""
              aria-invalid={err?.field === "dept"}
            >
              <option value="" disabled>
                Choose
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <label className="mt-4 flex min-h-11 items-center gap-2.5 text-sm sm:min-h-0">
          <input
            type="checkbox"
            name="tiu"
            required
            className={checkboxClass}
          />
          I study at Techno India University
        </label>
        <label className="mt-2 flex min-h-11 items-center gap-2.5 text-sm sm:min-h-0">
          <input
            type="checkbox"
            name="adult"
            required
            className={checkboxClass}
          />
          I'm 18 or older
        </label>
        {err && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {err.message}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className={`${primaryButton} mt-4`}
        >
          {busy && (
            <LoaderCircle
              size={16}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden
            />
          )}
          Ask to be added
        </button>
      </form>
    </div>
  );
}

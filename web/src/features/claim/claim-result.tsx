"use client";

import { Clock, UserRoundX, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Github } from "reicon-react";
import { useSessionId } from "@/hooks/use-session";
import { CONNECT } from "./connect";
import { primaryButton, secondaryButton } from "./parts";

// Spec screens 3B and 3D, plus "not open yet" and "too many tries".
export function ClaimResult() {
  const q = useSearchParams();
  const me = useSessionId();
  const r = q.get("r") ?? "error";
  const as = q.get("as");
  const own = q.get("own");

  if (r === "mismatch") {
    return (
      <Shell
        icon={<UserRoundX size={18} aria-hidden />}
        title="This profile isn't yours"
      >
        <p className="mt-2 text-base text-muted-foreground">
          You signed in as a different GitHub account than the one on this
          profile. Nothing was saved.
        </p>
        {as && (
          <p className="mt-5 flex items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm">
            <Github size={16} aria-hidden />@{as}
            <span className="ml-auto text-xs text-faint">you</span>
          </p>
        )}
        <div className="mt-5 grid gap-2">
          {own && me === own ? (
            <Link href="/me" className={primaryButton}>
              Manage your profile
            </Link>
          ) : own ? (
            <Link href="/claim/join" className={primaryButton}>
              Claim your own profile
            </Link>
          ) : (
            <Link href="/claim/join" className={primaryButton}>
              Join the board
            </Link>
          )}
          <a
            href="https://github.com/logout"
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryButton}
          >
            <Github size={16} aria-hidden />
            Use another GitHub account
          </a>
        </div>
        <p className="mt-3 text-center text-xs text-faint">
          To switch accounts, sign out of GitHub first, then come back and claim
          again.
        </p>
      </Shell>
    );
  }

  const copy: Record<
    string,
    { title: string; body: string; icon: React.ReactNode }
  > = {
    cancelled: {
      title: "Nothing was shared",
      body: "You cancelled on GitHub, or the sign-in link expired. Your profile is unchanged.",
      icon: <X size={18} aria-hidden />,
    },
    closed: {
      title: "Claiming opens soon",
      body: "Claiming profiles isn't switched on yet. Nothing was shared.",
      icon: <Clock size={18} aria-hidden />,
    },
    busy: {
      title: "Too many tries",
      body: "Wait a little and try again. Nothing was shared.",
      icon: <Clock size={18} aria-hidden />,
    },
    error: {
      title: "Something went wrong",
      body: "We couldn't finish signing you in. Nothing was saved. Try again in a minute.",
      icon: <X size={18} aria-hidden />,
    },
  };
  const c = copy[r] ?? copy.error!;
  return (
    <Shell icon={c.icon} title={c.title}>
      <p className="mt-2 text-base text-muted-foreground">{c.body}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {(r === "cancelled" || r === "error") && (
          <a href={CONNECT} className="px-btn dark">
            <Github size={16} aria-hidden />
            Try again
          </a>
        )}
        <Link href="/" className={`${secondaryButton} w-auto`}>
          Back to the board
        </Link>
      </div>
    </Shell>
  );
}

function Shell({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="mb-4 grid size-10 place-items-center rounded-lg bg-muted">
        {icon}
      </span>
      <h1 className="font-heading text-[1.4375rem] leading-[1.15] font-semibold tracking-[-0.03em]">
        {title}
      </h1>
      {children}
    </div>
  );
}

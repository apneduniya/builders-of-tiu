import { Check, EyeOff, GraduationCap, Link2, X } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Github } from "reicon-react";
import { Avatar } from "@/components/site/avatar";
import { ConsentNotice } from "@/features/claim/consent-notice";
import { checkboxClass, Point, primaryButton } from "@/features/claim/parts";
import { people, person } from "@/lib/data";

export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/claim/[id]">): Promise<Metadata> {
  const p = person((await params).id);
  return {
    title: p ? `Claim ${p.name}'s profile` : "Claim your profile",
    robots: { index: false },
  };
}

// Spec screen 2: what claiming does and exactly what GitHub shares, then one button.
export default async function ClaimPage({ params }: PageProps<"/claim/[id]">) {
  const p = person((await params).id);
  if (!p) notFound();
  const handle = p.github ?? p.id;
  return (
    <div className="mx-auto w-full max-w-[472px] px-4 pt-10 pb-16 sm:px-4 sm:pt-14">
      <div className="mb-6 flex items-center gap-3.5">
        <Avatar id={p.id} name={p.name} has={p.avatar} size={48} />
        <div className="min-w-0">
          <p className="truncate font-semibold tracking-[-0.01em]">{p.name}</p>
          <p className="text-sm text-faint">
            @{handle}
            {p.gh?.rank ? (
              <>
                {" · "}
                <span className="font-mono text-foreground tabular-nums">
                  #{p.gh.rank}
                </span>{" "}
                on the GitHub board
              </>
            ) : null}
          </p>
        </div>
      </div>

      {p.claimed ? (
        <>
          <h1 className="text-[1.625rem] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[1.8125rem]">
            This profile is already claimed
          </h1>
          <p className="mt-2.5 text-base text-muted-foreground">
            If it's yours, sign in with the same GitHub account to manage it.
          </p>
          <form action="/api/auth/start" method="get" className="mt-6">
            <input type="hidden" name="mode" value="signin" />
            <button type="submit" className={primaryButton}>
              <Github size={16} aria-hidden />
              Sign in with GitHub
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-[1.625rem] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[1.8125rem]">
            Claim your profile
          </h1>
          <p className="mt-2.5 text-base text-muted-foreground">
            Sign in with GitHub to prove @{handle} is you. Your score and rank
            stay exactly as they are.
          </p>
          <Suspense>
            <ConsentNotice />
          </Suspense>

          <section className="mt-7 overflow-hidden rounded-2xl border border-border bg-card">
            <div className="p-5 sm:px-6">
              <h2 className="mb-2.5 text-xs font-medium text-muted-foreground">
                Once it's yours, you can
              </h2>
              <ul className="grid gap-2.5">
                <Point icon={GraduationCap}>Set your year and department</Point>
                <Point icon={Link2}>
                  Link your LeetCode, LinkedIn and website
                </Point>
                <Point icon={EyeOff}>Hide your profile whenever you want</Point>
              </ul>
            </div>
            <div className="border-t border-border bg-muted/45 p-5 sm:px-6">
              <h2 className="mb-2.5 text-xs font-medium text-muted-foreground">
                What GitHub shares with us
              </h2>
              <ul className="grid gap-2.5">
                <Point icon={Check} note="Public data only.">
                  Your public username and account ID, to match this profile.
                </Point>
                <Point icon={X}>
                  Not your code, private repos or email. The sign-in is thrown
                  away right after.
                </Point>
              </ul>
            </div>
          </section>

          <form action="/api/auth/start" method="get" className="mt-5">
            <input type="hidden" name="u" value={p.id} />
            <input type="hidden" name="mode" value="claim" />
            <label className="flex min-h-11 items-center gap-2.5 text-sm sm:min-h-0">
              <input
                type="checkbox"
                name="adult"
                value="1"
                required
                className={checkboxClass}
              />
              I'm 18 or older
            </label>
            <button type="submit" className={`${primaryButton} mt-3 sm:mt-4`}>
              <Github size={16} aria-hidden />
              Continue with GitHub
            </button>
          </form>
          <p className="mt-3 text-center text-xs text-faint">
            GitHub asks you to confirm next. You can unclaim and delete
            everything later.
          </p>
        </>
      )}
    </div>
  );
}

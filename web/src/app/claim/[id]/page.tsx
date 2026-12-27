import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SceneCard } from "@/components/pixel/scene-card";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { ConsentNotice } from "@/features/claim/consent-notice";
import { primaryButton } from "@/features/claim/parts";
import { person } from "@/lib/data";

// drawn when someone first asks for it, then kept until its data changes (ADR 0015)
export const generateStaticParams = () => [];

export async function generateMetadata({
  params,
}: PageProps<"/claim/[id]">): Promise<Metadata> {
  const p = await person((await params).id);
  return {
    title: p ? `Claim ${p.name}'s profile` : "Claim your profile",
    robots: { index: false },
  };
}

// Spec screen 2: what claiming does and exactly what GitHub shares, then one button.
export default async function ClaimPage({ params }: PageProps<"/claim/[id]">) {
  const p = await person((await params).id);
  if (!p) notFound();
  const handle = p.github ?? p.id;
  return (
    <SceneCard>
      {p.claimed ? (
        <>
          <h1>This profile is already claimed</h1>
          <p className="lead">
            If it&apos;s yours, sign in with the same GitHub account to manage
            it.
          </p>
          <form action="/api/auth/start" method="get">
            <input type="hidden" name="mode" value="signin" />
            <button type="submit" className={primaryButton}>
              <PixelSprite name="github" size={18} />
              Sign in with GitHub
            </button>
          </form>
        </>
      ) : (
        <>
          <h1>Claim your profile</h1>
          <div className="px-who">
            <Avatar
              id={p.id}
              name={p.name}
              has={p.avatar}
              size={48}
              className="px-av"
            />
            <div className="min-w-0">
              <b>{p.name}</b>
              <small>
                @{handle}
                {p.gh?.rank ? ` · #${p.gh.rank} on the GitHub board` : ""}
              </small>
            </div>
          </div>
          <p className="lead">
            Sign in with GitHub to prove @{handle} is you. Your score and rank
            stay exactly as they are.
          </p>
          <Suspense>
            <ConsentNotice />
          </Suspense>
          <p style={{ margin: "18px 0 0", fontWeight: 550 }}>
            Once it&apos;s yours, you can
          </p>
          <ul className="px-ok">
            <li>
              <PixelSprite name="calendar" size={18} />
              Set your year and department
            </li>
            <li>
              <PixelSprite name="link" size={18} />
              Link your LeetCode, LinkedIn and website
            </li>
          </ul>
          <div className="px-shares">
            <p className="t">What GitHub shares with us</p>
            <div>
              <b>Your public username and account ID</b>
              <small>To match this profile. Public data only.</small>
            </div>
            <div>
              <b>Your email</b>
              <small>Never shown on the site.</small>
            </div>
            <div>
              <b>Nothing else</b>
              <small>
                Not your code or private repos. The sign-in is thrown away right
                after.
              </small>
            </div>
          </div>
          <form action="/api/auth/start" method="get">
            <input type="hidden" name="u" value={p.id} />
            <input type="hidden" name="mode" value="claim" />
            <label className="px-check">
              <input
                type="checkbox"
                name="adult"
                value="1"
                required
                className="px-box"
              />
              I&apos;m 18 or older
            </label>
            <button type="submit" className={primaryButton}>
              <PixelSprite name="github" size={18} />
              Continue with GitHub
            </button>
          </form>
          <p className="px-fine">
            Builders of TIU is made by a TIU student. It isn&apos;t run by
            GitHub or the university. GitHub asks you to confirm next. After
            that, your visits here are recorded with your GitHub name. You can
            unclaim later, which deletes your details and email.
          </p>
        </>
      )}
    </SceneCard>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Github } from "reicon-react";
import { SceneCard } from "@/components/pixel/scene-card";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { ConsentNotice } from "@/features/claim/consent-notice";
import { primaryButton } from "@/features/claim/parts";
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
    <SceneCard>
      {p.claimed ? (
        <>
          <h1>this profile is already claimed</h1>
          <p className="lead">
            if it&apos;s yours, sign in with the same github account to manage
            it.
          </p>
          <form action="/api/auth/start" method="get" style={{ marginTop: 24 }}>
            <input type="hidden" name="mode" value="signin" />
            <button type="submit" className={primaryButton}>
              <Github size={16} aria-hidden />
              sign in with github
            </button>
          </form>
        </>
      ) : (
        <>
          <h1>claim your profile</h1>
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
                {p.gh?.rank ? ` · #${p.gh.rank} on the github board` : ""}
              </small>
            </div>
          </div>
          <p className="lead">
            sign in with github to prove @{handle} is you. your score and rank
            stay exactly as they are.
          </p>
          <Suspense>
            <ConsentNotice />
          </Suspense>
          <p style={{ margin: "18px 0 0", fontWeight: 550 }}>
            once it&apos;s yours, you can
          </p>
          <ul className="px-ok">
            <li>
              <PixelSprite name="sprout" />
              set your year and department
            </li>
            <li>
              <PixelSprite name="star" />
              link your leetcode, linkedin and website
            </li>
          </ul>
          <div className="px-shares">
            <p className="t">what github shares with us</p>
            <div>
              <b>your public username and account id</b>
              <small>to match this profile. public data only.</small>
            </div>
            <div>
              <b>nothing else</b>
              <small>
                not your code, private repos or email. the sign-in is thrown
                away right after.
              </small>
            </div>
          </div>
          <form action="/api/auth/start" method="get">
            <input type="hidden" name="u" value={p.id} />
            <input type="hidden" name="mode" value="claim" />
            <label className="px-check">
              <input type="checkbox" name="adult" value="1" required />
              i&apos;m 18 or older
            </label>
            <button type="submit" className={primaryButton}>
              <Github size={16} aria-hidden />
              continue with github
            </button>
          </form>
          <p className="px-fine">
            github asks you to confirm next. you can unclaim and delete
            everything later.
          </p>
        </>
      )}
    </SceneCard>
  );
}

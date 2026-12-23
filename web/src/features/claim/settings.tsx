"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { SceneCard } from "@/components/pixel/scene-card";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { Contents } from "@/components/site/contents";
import {
  APP_INSTALL_URL,
  classOptions,
  DEPARTMENTS,
  yearFromClass,
} from "@/lib/claims";
import { siteLabel } from "@/lib/format";
import { claimIndexQuery, type IndexPerson, meQuery } from "@/lib/query";
import { syncSession } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ApiError, call, type Me } from "./client";
import { LeetCodeDialog } from "./leetcode-dialog";
import {
  fieldLabel,
  inputClass,
  primaryButton,
  Section,
  Select,
} from "./parts";
import { UnclaimDialog } from "./unclaim-dialog";
import "./settings.css";

type OnChange = (patch: Partial<Me>) => void;

const SECTIONS = [
  ["about", "About you"],
  ["links", "Links"],
  ["private", "Private work"],
  ["unclaim", "Unclaim"],
] as const;

export function Settings() {
  const client = useQueryClient();
  const { data: me, isPending, isFetching, refetch } = useQuery(meQuery);
  // only the name, photo and counts: settings still open when this file can't load
  const index = useQuery(claimIndexQuery);
  // signed out here, in another tab, or because the session ran out: the server cleared the cookie, so read it again
  useEffect(() => {
    if (me === null) syncSession();
  }, [me]);
  // merged into what is there now, so two answers arriving together don't undo each other
  const onChange = async (patch: Partial<Me>) => {
    await client.cancelQueries({ queryKey: meQuery.queryKey });
    client.setQueryData(meQuery.queryKey, (old) => old && { ...old, ...patch });
  };

  if (isPending || (me && index.isPending))
    return (
      <Center>
        <LoaderCircle
          size={26}
          className="animate-spin text-foreground motion-reduce:animate-none"
          aria-hidden
        />
        <p className="mt-4 text-[17px] font-semibold">Checking it's you…</p>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Loading your profile settings
        </p>
      </Center>
    );
  // a failed check on return keeps the settings already on screen
  if (me === undefined)
    return (
      <Center>
        <p className="text-[17px] font-semibold">
          We couldn't load your settings
        </p>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Check your connection and try again.
        </p>
        <button
          type="button"
          className="px-btn mt-5"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          Try again
        </button>
      </Center>
    );
  if (me === null)
    return (
      <SceneCard scene="river" seed={3}>
        <h1>Manage your profile</h1>
        <p className="lead">
          Connect your GitHub to edit your profile. If you haven&apos;t claimed
          it yet, or you aren&apos;t on the board, this gets you there too.
        </p>
        <form action="/api/auth/start" method="get" style={{ marginTop: 26 }}>
          <input type="hidden" name="mode" value="signin" />
          <button type="submit" className={primaryButton}>
            <PixelSprite name="github" size={18} /> Connect GitHub
          </button>
        </form>
      </SceneCard>
    );
  return (
    <Ready
      me={me}
      person={index.data?.people[me.personId] ?? null}
      onChange={onChange}
    />
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <output className="mx-auto flex min-h-[50vh] max-w-sm flex-col items-center justify-center px-4 text-center">
      {children}
    </output>
  );
}

function Ready({
  me,
  person,
  onChange,
}: {
  me: Me;
  person: IndexPerson | null;
  onChange: OnChange;
}) {
  const name = person?.name ?? me.login;
  const claimed = new Date(me.claimedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  const out = useMutation({
    mutationFn: () => call("/api/auth/signout", { method: "POST" }),
    onSuccess: () => {
      syncSession();
      window.location.assign("/");
    },
  });
  return (
    <>
      {/* the profile's own header, so the page reads as the back of the page it edits */}
      <section className="px-wrap px-phead px-setid">
        <div className="px-idrow">
          <Avatar
            id={me.personId}
            name={name}
            has={!!person?.avatar}
            size={112}
            priority
            fluid
            className="px-face"
          />
          <div className="px-idname min-w-0">
            <h1>Your profile</h1>
            <p className="px-sub">
              {name}
              {me.number ? ` · Builder no.\u00a0${me.number}` : ""} ·{" "}
              {`claimed ${claimed}`.replaceAll(" ", "\u00a0")}
            </p>
          </div>
          <div className="px-acts">
            {person && (
              <Link href={`/u/${me.personId}`} className="px-btn">
                <PixelSprite name="user" size={18} />
                View profile
              </Link>
            )}
            <button
              type="button"
              onClick={() => out.mutate()}
              className="px-btn"
            >
              <PixelSprite name="logout" size={18} />
              Sign out
            </button>
          </div>
        </div>
        {out.isError && (
          <p role="alert" className="px-msg mt-4 text-destructive">
            You're still signed in. {out.error.message}
          </p>
        )}
      </section>
      <div className="px-wrap">
        <div className="px-mdoc px-setdoc">
          <Contents entries={SECTIONS} label="Settings sections" chips />
          <div className="px-setmain">
            {!person && (
              <output className="px-setnote">
                Your profile page goes live within about an hour. What you set
                here will be on it.
              </output>
            )}
            <AboutSection me={me} onChange={onChange} />
            <LinksSection me={me} person={person} onChange={onChange} />
            <PrivateSection me={me} person={person} onChange={onChange} />
            <Section
              id="unclaim"
              title="Unclaim and delete"
              description="Signs you out and deletes everything you set here. If you were on the board before, your public GitHub data stays there like everyone else's. If you joined by connecting GitHub, you come off it. This can't be undone, but you can claim again any time."
            >
              <div className="mt-5">
                <UnclaimDialog />
              </div>
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}

type Result = { ok: boolean; message: string; field?: string } | null;

function SaveButton({ busy }: { busy: boolean }) {
  return (
    <button type="submit" className="px-btn dark" aria-disabled={busy}>
      {busy && (
        <LoaderCircle
          size={16}
          className="animate-spin motion-reduce:animate-none"
          aria-hidden
        />
      )}
      Save
    </button>
  );
}

/** What became of the last save, or that there is something to save. An error stays until the next try. */
function SaveNote({
  id,
  dirty,
  result,
}: {
  id?: string;
  dirty: boolean;
  result: Result;
}) {
  if (result && !result.ok)
    return (
      <span id={id} role="alert" className="px-msg text-destructive">
        {result.message}
      </span>
    );
  return (
    <output id={id} className={cn("px-msg", !dirty && "text-up")}>
      {dirty ? "Not saved yet" : result ? result.message : ""}
    </output>
  );
}

function useSave(onChange: OnChange) {
  const client = useQueryClient();
  const m = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      call<Me>("/api/me", { method: "PATCH", body: JSON.stringify(patch) }),
    // only what was sent: the other sections may have an answer of their own on the way
    onSuccess: (me, patch) =>
      onChange(
        Object.fromEntries(
          Object.keys(patch).map((k) => [k, me[k as keyof Me]]),
        ),
      ),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401)
        client.setQueryData(meQuery.queryKey, null);
    },
  });
  const result: Result = m.isSuccess
    ? { ok: true, message: "Saved" }
    : m.error
      ? {
          ok: false,
          message: m.error.message,
          field: m.error instanceof ApiError ? m.error.field : undefined,
        }
      : null;
  const save = (patch: Record<string, unknown>, onSaved?: (me: Me) => void) => {
    if (!m.isPending) m.mutate(patch, { onSuccess: onSaved });
  };
  return { busy: m.isPending, result, save };
}

/** A field being edited. It follows the saved value (changed in another tab, say) until the owner types in it. */
function useDraft(saved: string) {
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  if (saved !== base) {
    setBase(saved);
    if (draft === base) setDraft(saved);
  }
  return [draft, setDraft] as const;
}

function AboutSection({ me, onChange }: { me: Me; onChange: OnChange }) {
  const [classOf, setClassOf] = useDraft(me.classOf ? String(me.classOf) : "");
  const [dept, setDept] = useDraft(me.dept ?? "");
  const { busy, result, save } = useSave(onChange);
  const id = useId();
  const y = classOf ? yearFromClass(Number(classOf)) : null; // null once the class has finished
  const dirty =
    classOf !== (me.classOf ? String(me.classOf) : "") ||
    dept !== (me.dept ?? "");
  return (
    <Section
      id="about"
      title="About you"
      description="Shown on your profile and used by the board's year and department filters."
    >
      <form
        className="px-setform"
        onSubmit={(e) => {
          e.preventDefault();
          save({
            classOf: classOf ? Number(classOf) : null,
            dept: dept || null,
          });
        }}
      >
        <div>
          <label htmlFor={`${id}-class`} className={fieldLabel}>
            Graduating in
          </label>
          <Select
            id={`${id}-class`}
            name="classOf"
            value={classOf}
            onChange={(e) => setClassOf(e.target.value)}
            aria-describedby={`${id}-year`}
            aria-invalid={result?.field === "classOf"}
          >
            <option value="">Not set</option>
            {classOptions().map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
          <span id={`${id}-year`} className="px-hint">
            {!classOf
              ? "Sets your year on the board."
              : y
                ? `Shows as ${y} year. It moves up each July on its own.`
                : "Your class has finished, so no year is shown."}
          </span>
        </div>
        <div>
          <label htmlFor={`${id}-dept`} className={fieldLabel}>
            Department
          </label>
          <Select
            id={`${id}-dept`}
            name="dept"
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            aria-invalid={result?.field === "dept"}
          >
            <option value="">Not set</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </div>
        <div className="px-save">
          <SaveButton busy={busy} />
          <SaveNote dirty={dirty} result={result} />
        </div>
      </form>
    </Section>
  );
}

/** One thing on a hairline: its pixel mark, what it is and says, and what you can do about it. */
function Row({
  icon,
  title,
  children,
  action,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="px-setrow">
      {icon}
      <div className="min-w-0">
        {title}
        {children}
      </div>
      {action && <div className="do">{action}</div>}
    </div>
  );
}

const linkedinLabel = (url: string | null) =>
  url?.replace(/^https:\/\/www\./, "") ?? "";

function LinksSection({
  me,
  person,
  onChange,
}: {
  me: Me;
  person: IndexPerson | null;
  onChange: OnChange;
}) {
  const [linkedin, setLinkedin] = useDraft(linkedinLabel(me.linkedin));
  const { busy, result, save } = useSave(onChange);
  const id = useId();
  const removeLc = useMutation({
    mutationFn: () => call("/api/me/leetcode/verify", { method: "DELETE" }),
    onSuccess: () =>
      onChange({ leetcode: null, leetcodeVerifiedAt: null, challenge: null }),
  });
  return (
    <Section
      id="links"
      title="Links"
      description="Your profile shows GitHub, LeetCode, LinkedIn and your own website. Nothing else."
    >
      <div className="px-setrows">
        <Row
          icon={<PixelSprite name="leetcode" size={24} />}
          title={
            <p className="t">
              LeetCode
              {me.leetcode && (
                <span className="ok">
                  <PixelSprite name="check" size={12} />
                  Verified
                </span>
              )}
            </p>
          }
          action={
            me.leetcode ? (
              <button
                type="button"
                className="px-btn"
                onClick={() => removeLc.mutate()}
                disabled={removeLc.isPending}
              >
                Remove
              </button>
            ) : (
              <LeetCodeDialog me={me} onChange={onChange} />
            )
          }
        >
          <p>
            {me.leetcode
              ? `leetcode.com/u/${me.leetcode}`
              : me.challenge?.queued
                ? `Checking ${me.challenge.handle} within the hour`
                : "Not linked. A one-time code proves the account is yours."}
          </p>
          {removeLc.isError && (
            <p role="alert" className="text-destructive">
              {removeLc.error.message}
            </p>
          )}
        </Row>
        <Row
          icon={<PixelSprite name="linkedin" size={24} />}
          title={
            <label htmlFor={`${id}-li`} className="t">
              LinkedIn
            </label>
          }
        >
          <form
            className="px-setli"
            onSubmit={(e) => {
              e.preventDefault();
              save({ linkedin: linkedin.trim() || null }, (now) =>
                // show it the way it was kept, unless they have typed on
                setLinkedin((d) =>
                  d === linkedin ? linkedinLabel(now.linkedin) : d,
                ),
              );
            }}
          >
            <input
              id={`${id}-li`}
              name="linkedin"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="linkedin.com/in/your-name"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              className={inputClass}
              aria-describedby={`${id}-li-note`}
              aria-invalid={result?.field === "linkedin"}
            />
            <SaveButton busy={busy} />
            <SaveNote
              id={`${id}-li-note`}
              dirty={linkedin !== linkedinLabel(me.linkedin)}
              result={result}
            />
          </form>
        </Row>
        <Row
          icon={<PixelSprite name="globe" size={24} />}
          title={<p className="t">Website</p>}
          action={
            <a
              href="https://github.com/settings/profile"
              rel="noopener noreferrer"
              target="_blank"
            >
              Change on GitHub
            </a>
          }
        >
          <p>
            {person?.website
              ? `${siteLabel(person.website)}, from your GitHub profile`
              : "Add one to the website field on your GitHub profile."}
          </p>
        </Row>
      </div>
    </Section>
  );
}

function PrivateSection({
  me,
  person,
  onChange,
}: {
  me: Me;
  person: IndexPerson | null;
  onChange: OnChange;
}) {
  const weeks = person?.privateWeeks ?? 0;
  const verified = person?.verifiedWeeks ?? 0;
  return (
    <Section
      id="private"
      title="Private work"
      description="Weeks where you only worked in private repos count at 25%, the same for everyone. We can only see them if GitHub shows them."
    >
      <div className="px-setrows">
        <Row
          icon={
            <PixelSprite
              name={weeks > 0 ? "check" : "lock"}
              size={24}
              className={weeks > 0 ? "text-up" : "text-faint"}
            />
          }
          title={
            <p className="t">
              {weeks > 0
                ? "Private contributions are on"
                : "No private-only weeks counted"}
            </p>
          }
          action={
            <a
              href="https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/showing-your-private-contributions-and-achievements-on-your-profile"
              rel="noopener noreferrer"
              target="_blank"
            >
              How to turn this on or off
            </a>
          }
        >
          <p>
            {weeks > 0
              ? `${weeks} private-only ${weeks === 1 ? "week" : "weeks"} counted this year`
              : "If you work in private repos, turn on private contributions on GitHub."}
          </p>
        </Row>
        {APP_INSTALL_URL && (
          <VerifyPrivate me={me} verified={verified} onChange={onChange} />
        )}
      </div>
    </Section>
  );
}

const APP_NOTICE: Record<string, { tone: "ok" | "error"; text: string }> = {
  ok: {
    tone: "ok",
    text: "Connected. Your verified weeks show up within the hour.",
  },
  mismatch: {
    tone: "error",
    text: "That install isn't on your own GitHub account, so we didn't use it. Install it on your personal account.",
  },
  signin: { tone: "error", text: "Sign in again, then connect the app." },
  error: {
    tone: "error",
    text: "We couldn't check the install with GitHub. Try again in a minute.",
  },
  closed: {
    tone: "error",
    text: "Verifying private work isn't switched on yet.",
  },
};

/** Tier 2 (ADR 0008): the student installs the GitHub App on private repos they pick; verified weeks count 75%. */
function VerifyPrivate({
  me,
  verified,
  onChange,
}: {
  me: Me;
  verified: number;
  onChange: OnChange;
}) {
  const q = useSearchParams();
  const notice = APP_NOTICE[q.get("app") ?? ""];
  const remove = useMutation({
    mutationFn: () => call("/api/me/app", { method: "DELETE" }),
    onSuccess: () => onChange({ privateVerifiedAt: null }),
  });
  return (
    <Row
      icon={
        me.privateVerifiedAt ? (
          <PixelSprite name="check" size={24} className="text-up" />
        ) : (
          <PixelSprite name="github" size={24} />
        )
      }
      title={
        <p className="t">
          {me.privateVerifiedAt
            ? "Private work verified"
            : "Verify private work (optional)"}
        </p>
      }
      action={
        <>
          <a
            href={APP_INSTALL_URL!}
            rel="noopener noreferrer"
            className="px-btn"
          >
            {me.privateVerifiedAt ? "Change repos" : "Choose repos"}
          </a>
          {me.privateVerifiedAt && (
            <button
              type="button"
              className="px-btn"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              Remove
            </button>
          )}
        </>
      }
    >
      <p>
        {me.privateVerifiedAt
          ? verified > 0
            ? `${verified} private ${verified === 1 ? "week" : "weeks"} verified, counted at 75%.`
            : "Your verified weeks show up within the hour."
          : "Install the Builders of TIU app on the private repos you choose. Weeks it can confirm count at 75% instead of 25%."}
      </p>
      <p className="mt-1.5">
        The app can only see those repos' names and weekly commit counts, never
        your code. We keep just the weekly totals.
      </p>
      {remove.isError && (
        <p role="alert" className="mt-1.5 text-destructive">
          {remove.error.message}
        </p>
      )}
      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "mt-1.5",
            notice.tone === "error" ? "text-destructive" : "text-up",
          )}
        >
          {notice.text}
        </p>
      )}
    </Row>
  );
}

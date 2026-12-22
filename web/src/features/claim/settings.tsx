"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  CircleDashed,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Github, Globe, Linkedin } from "reicon-react";
import { SceneCard } from "@/components/pixel/scene-card";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { Button } from "@/components/ui/button";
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
        <p className="mt-4 font-semibold">Checking it's you</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Loading your profile settings
        </p>
      </Center>
    );
  // a failed check on return keeps the settings already on screen
  if (me === undefined)
    return (
      <Center>
        <p className="font-semibold">We couldn't load your settings</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check your connection and try again.
        </p>
        <Button
          variant="outline"
          className="mt-5"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          Try again
        </Button>
      </Center>
    );
  if (me === null)
    return (
      <SceneCard scene="river" seed={3}>
        <h1>Manage your profile</h1>
        <p className="lead">
          Sign in with the GitHub account on your profile. If you haven&apos;t
          claimed it yet, find yourself on the board and press Claim profile.
        </p>
        <form action="/api/auth/start" method="get" style={{ marginTop: 26 }}>
          <input type="hidden" name="mode" value="signin" />
          <button type="submit" className={primaryButton}>
            <PixelSprite name="github" size={18} /> Sign in with GitHub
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
  const signOut = () => out.mutate();
  return (
    <div className="mx-auto grid max-w-[1200px] gap-6 px-4 pt-6 pb-10 sm:px-6 sm:pt-10 lg:grid-cols-[240px_minmax(0,760px)] lg:gap-12">
      {/* side: who, sections, profile, sign out (desktop) */}
      <aside className="hidden lg:block">
        <div className="sticky top-24">
          <div className="mb-5 flex items-center gap-3">
            <Avatar
              id={me.personId}
              name={name}
              has={!!person?.avatar}
              size={40}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="text-xs text-faint">Claimed {claimed}</p>
            </div>
          </div>
          <nav aria-label="Settings sections" className="grid text-sm">
            {SECTIONS.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="rounded-lg px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="mx-2.5 my-4 h-px bg-border" />
          <div className="grid text-sm">
            <Link
              href={`/u/${me.personId}`}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              View your profile <ArrowUpRight size={13} aria-hidden />
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg px-2.5 py-1.5 text-left text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="grid min-w-0 content-start gap-4 sm:gap-5">
        {/* phone header */}
        <div className="flex items-center gap-3 lg:hidden">
          <Avatar
            id={me.personId}
            name={name}
            has={!!person?.avatar}
            size={40}
          />
          <div className="min-w-0">
            <h1 className="font-heading text-[1.4375rem] leading-[1.1] font-semibold tracking-[-0.03em]">
              Your profile
            </h1>
            <p className="mt-0.5 text-xs text-faint">
              Claimed {claimed} ·{" "}
              <Link
                href={`/u/${me.personId}`}
                className="text-muted-foreground underline decoration-line-2 underline-offset-4"
              >
                View profile
              </Link>{" "}
              ·{" "}
              <button
                type="button"
                onClick={signOut}
                className="text-muted-foreground underline decoration-line-2 underline-offset-4"
              >
                Sign out
              </button>
            </p>
          </div>
        </div>
        <nav
          aria-label="Settings sections"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] lg:hidden"
        >
          {SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-muted-foreground"
            >
              {label}
            </a>
          ))}
        </nav>
        <h1 className="hidden font-heading text-[1.8125rem] leading-[1.1] font-semibold tracking-[-0.035em] lg:block">
          Your profile
        </h1>
        <Banner />
        {out.isError && (
          <p role="alert" className="text-sm text-destructive">
            You're still signed in. {out.error.message}
          </p>
        )}

        <AboutSection me={me} onChange={onChange} />
        <LinksSection me={me} person={person} onChange={onChange} />
        <PrivateSection me={me} person={person} onChange={onChange} />
        <Section
          id="unclaim"
          tone="danger"
          title="Unclaim and delete"
          description="Signs you out and deletes everything you set here. Your public GitHub data stays on the board like everyone else's."
          footer={
            <>
              <span>
                This can't be undone, but you can claim again any time.
              </span>
              <span className="ml-auto">
                <UnclaimDialog />
              </span>
            </>
          }
        />
      </div>
    </div>
  );
}

function Banner() {
  const q = useSearchParams();
  if (q.get("welcome") !== "1") return null;
  return (
    <output className="flex items-start gap-2.5 rounded-lg bg-muted px-4 py-3 text-sm">
      <Check
        size={16}
        strokeWidth={2.4}
        className="mt-0.5 shrink-0 text-up"
        aria-hidden
      />
      <span>
        <b className="font-semibold">This profile is yours now.</b>{" "}
        <span className="text-muted-foreground">
          Changes you make here show on the site within an hour.
        </span>
      </span>
    </output>
  );
}

/** Save button with its own result line, for the footer bar of a section. */
function SaveBar({
  note,
  busy,
  result,
  form,
}: {
  note: string;
  busy: boolean;
  result: { ok: boolean; message: string } | null;
  form: string;
}) {
  return (
    <>
      <span>{note}</span>
      <span className="ml-auto flex items-center gap-3">
        {result && (
          <span
            role={result.ok ? "status" : "alert"}
            className={cn(
              "text-xs",
              result.ok ? "text-up" : "text-destructive",
            )}
          >
            {result.message}
          </span>
        )}
        <Button type="submit" form={form} size="sm" disabled={busy}>
          {busy && (
            <LoaderCircle
              className="animate-spin motion-reduce:animate-none"
              aria-hidden
            />
          )}
          Save
        </Button>
      </span>
    </>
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
  const result = m.isSuccess
    ? { ok: true, message: "Saved", field: undefined }
    : m.error
      ? {
          ok: false,
          message: m.error.message,
          field: m.error instanceof ApiError ? m.error.field : undefined,
        }
      : null;
  return { busy: m.isPending, result, save: m.mutate };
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
  return (
    <Section
      id="about"
      title="About you"
      description="Shown on your profile and used by the board's year and department filters."
      footer={
        <SaveBar
          form={`${id}-about`}
          note="Your year moves up each July on its own."
          busy={busy}
          result={result}
        />
      }
    >
      <form
        id={`${id}-about`}
        className="mt-5 grid gap-4 sm:grid-cols-2"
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
          <span id={`${id}-year`} className="mt-1.5 block text-xs text-faint">
            {!classOf
              ? "Sets your year on the board."
              : y
                ? `Shows as ${y} year.`
                : "Your class has finished, so no year is shown."}
          </span>
        </div>
        <div>
          <label htmlFor={`${id}-dept`} className={fieldLabel}>
            Department
          </label>
          <Select
            id={`${id}-dept`}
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
      </form>
    </Section>
  );
}

function LinkRow({
  icon,
  children,
  action,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-t border-border py-3.5 first:border-t-0">
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] border border-border">
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      {action && (
        <div className="flex shrink-0 items-center gap-2.5">{action}</div>
      )}
    </div>
  );
}

function LinksSection({
  me,
  person,
  onChange,
}: {
  me: Me;
  person: IndexPerson | null;
  onChange: OnChange;
}) {
  const [linkedin, setLinkedin] = useDraft(
    me.linkedin?.replace(/^https:\/\/www\./, "") ?? "",
  );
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
      footer={
        <SaveBar
          form={`${id}-links`}
          note="LeetCode is linked with a one-time code, so nobody can borrow someone else's."
          busy={busy}
          result={result}
        />
      }
    >
      <div className="mt-3">
        <LinkRow
          icon={<PixelSprite name="leetcode" size={18} />}
          action={
            me.leetcode ? (
              <>
                <span className="flex items-center gap-1 text-xs font-medium text-up">
                  <Check size={13} strokeWidth={2.6} aria-hidden /> Verified
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeLc.mutate()}
                  disabled={removeLc.isPending}
                >
                  Remove
                </Button>
              </>
            ) : (
              <LeetCodeDialog me={me} onChange={onChange} />
            )
          }
        >
          <p className="text-sm font-medium">LeetCode</p>
          <p className="truncate text-xs text-faint">
            {me.leetcode
              ? `leetcode.com/u/${me.leetcode}`
              : me.challenge?.queued
                ? `Checking ${me.challenge.handle} within the hour`
                : "Not linked"}
          </p>
          {removeLc.isError && (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {removeLc.error.message}
            </p>
          )}
        </LinkRow>
        <LinkRow icon={<Linkedin size={15} aria-hidden />}>
          <form
            id={`${id}-links`}
            onSubmit={(e) => {
              e.preventDefault();
              save({ linkedin: linkedin.trim() || null });
            }}
          >
            <label
              htmlFor={`${id}-li`}
              className="mb-1.5 block text-sm font-medium"
            >
              LinkedIn
            </label>
            <input
              id={`${id}-li`}
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="linkedin.com/in/your-name"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              className={cn(inputClass, "max-w-[360px]")}
              aria-invalid={result?.field === "linkedin"}
            />
          </form>
        </LinkRow>
        <LinkRow
          icon={<Globe size={15} aria-hidden />}
          action={
            <a
              href="https://github.com/settings/profile"
              rel="noopener noreferrer"
              target="_blank"
              className="text-xs text-muted-foreground underline decoration-line-2 underline-offset-4 hover:text-foreground"
            >
              Change on GitHub
            </a>
          }
        >
          <p className="text-sm font-medium">Website</p>
          <p className="truncate text-xs text-faint">
            {person?.website
              ? `${siteLabel(person.website)} · from your GitHub profile`
              : "Add one to the website field on your GitHub profile"}
          </p>
        </LinkRow>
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
      <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-lg border border-border px-4 py-3.5">
        {weeks > 0 ? (
          <CircleCheck size={18} className="shrink-0 text-up" aria-hidden />
        ) : (
          <CircleDashed size={18} className="shrink-0 text-faint" aria-hidden />
        )}
        <div className="min-w-0 basis-[calc(100%-32px)] text-sm sm:flex-1 sm:basis-auto">
          <p className="font-medium">
            {weeks > 0
              ? "Private contributions are on"
              : "No private-only weeks counted"}
          </p>
          <p className="text-muted-foreground">
            {weeks > 0 ? (
              <>
                <span className="font-mono tabular-nums">{weeks}</span>{" "}
                private-only {weeks === 1 ? "week" : "weeks"} counted this year
              </>
            ) : (
              "If you work in private repos, turn on private contributions on GitHub."
            )}
          </p>
        </div>
        <a
          href="https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/showing-your-private-contributions-and-achievements-on-your-profile"
          rel="noopener noreferrer"
          target="_blank"
          className="ml-8 text-xs text-muted-foreground underline decoration-line-2 underline-offset-4 hover:text-foreground sm:ml-0"
        >
          How to turn this on or off
        </a>
      </div>
      {APP_INSTALL_URL && (
        <VerifyPrivate me={me} verified={verified} onChange={onChange} />
      )}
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
    <div className="mt-3 rounded-lg border border-border px-4 py-3.5">
      <div className="flex flex-wrap items-start gap-x-3.5 gap-y-3">
        {me.privateVerifiedAt ? (
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-up"
            aria-hidden
          />
        ) : (
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-faint"
            aria-hidden
          />
        )}
        <div className="min-w-0 basis-[calc(100%-32px)] text-sm sm:flex-1 sm:basis-auto">
          <p className="font-medium">
            {me.privateVerifiedAt
              ? "Private work verified"
              : "Verify private work (optional)"}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            {me.privateVerifiedAt ? (
              verified > 0 ? (
                <>
                  <span className="font-mono tabular-nums">{verified}</span>{" "}
                  private {verified === 1 ? "week" : "weeks"} verified, counted
                  at 75%.
                </>
              ) : (
                "Your verified weeks show up within the hour."
              )
            ) : (
              "Install the Builders of TIU app on the private repos you choose. Weeks it can confirm count at 75% instead of 25%."
            )}
          </p>
          <p className="mt-1.5 text-xs text-faint">
            The app can only see those repos' names and weekly commit counts,
            never your code. We keep just the weekly totals.
          </p>
        </div>
        <div className="ml-8 flex shrink-0 gap-2 sm:ml-0">
          <Button asChild variant="outline" size="sm">
            <a href={APP_INSTALL_URL!} rel="noopener noreferrer">
              <Github aria-hidden size={14} />
              {me.privateVerifiedAt ? "Change repos" : "Choose repos"}
            </a>
          </Button>
          {me.privateVerifiedAt && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
      {remove.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {remove.error.message}
        </p>
      )}
      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "mt-3 text-sm",
            notice.tone === "error" ? "text-destructive" : "text-up",
          )}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}

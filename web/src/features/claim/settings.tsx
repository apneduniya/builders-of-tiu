"use client";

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
import { useCallback, useEffect, useId, useState } from "react";
import { Github, Globe, Linkedin } from "reicon-react";
import { Avatar } from "@/components/site/avatar";
import { LeetCodeIcon } from "@/components/site/brand-icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { sessionChanged } from "@/hooks/use-session";
import {
  APP_INSTALL_URL,
  classOptions,
  DEPARTMENTS,
  yearFromClass,
} from "@/lib/claims";
import { siteLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { api, type Me } from "./client";
import { LeetCodeDialog } from "./leetcode-dialog";
import {
  fieldLabel,
  inputClass,
  primaryButton,
  Section,
  Select,
} from "./parts";
import { UnclaimDialog } from "./unclaim-dialog";

type IndexPerson = {
  name: string;
  github: string | null;
  website: string | null;
  avatar: boolean;
  rank: number | null;
  claimed: boolean;
  privateWeeks: number;
  verifiedWeeks: number;
};

type Load =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error" }
  | { kind: "ready"; me: Me; person: IndexPerson | null };

const SECTIONS = [
  ["about", "About you"],
  ["links", "Links"],
  ["private", "Private work"],
  ["visibility", "Visibility"],
  ["unclaim", "Unclaim"],
] as const;

export function Settings() {
  const [s, setS] = useState<Load>({ kind: "loading" });
  const load = useCallback(async () => {
    try {
      const [me, index] = await Promise.all([
        api<Me>("/api/me"),
        fetch("/claim-index.json").then((r) =>
          r.ok
            ? (r.json() as Promise<{ people: Record<string, IndexPerson> }>)
            : null,
        ),
      ]);
      if (me.status === 401) {
        sessionChanged();
        setS({ kind: "signed-out" });
      } else if (!me.ok) setS({ kind: "error" });
      else
        setS({
          kind: "ready",
          me: me.data,
          person: index?.people[me.data.personId] ?? null,
        });
    } catch {
      setS({ kind: "error" });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (s.kind === "loading")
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
  if (s.kind === "error")
    return (
      <Center>
        <p className="font-semibold">We couldn't load your settings</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check your connection and try again.
        </p>
        <Button variant="outline" className="mt-5" onClick={load}>
          Try again
        </Button>
      </Center>
    );
  if (s.kind === "signed-out")
    return (
      <div className="mx-auto w-full max-w-[472px] px-4 pt-14 pb-16">
        <h1 className="text-[1.625rem] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[1.8125rem]">
          Manage your profile
        </h1>
        <p className="mt-2.5 text-base text-muted-foreground">
          Sign in with the GitHub account on your profile. If you haven't
          claimed it yet, find yourself on the board and press Claim profile.
        </p>
        <form action="/api/auth/start" method="get" className="mt-6">
          <input type="hidden" name="mode" value="signin" />
          <button type="submit" className={primaryButton}>
            <Github size={16} aria-hidden /> Sign in with GitHub
          </button>
        </form>
      </div>
    );
  return (
    <Ready me={s.me} person={s.person} onChange={(me) => setS({ ...s, me })} />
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
  onChange: (m: Me) => void;
}) {
  const name = person?.name ?? me.login;
  const claimed = new Date(me.claimedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  const signOut = async () => {
    await api("/api/auth/signout", { method: "POST" }).catch(() => undefined);
    sessionChanged();
    window.location.assign("/");
  };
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
            <h1 className="text-[1.4375rem] leading-[1.1] font-semibold tracking-[-0.03em]">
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
        <h1 className="hidden text-[1.8125rem] leading-[1.1] font-semibold tracking-[-0.035em] lg:block">
          Your profile
        </h1>
        <Banner hidden={me.hidden} />

        <AboutSection me={me} onChange={onChange} />
        <LinksSection me={me} person={person} onChange={onChange} />
        <PrivateSection me={me} person={person} onChange={onChange} />
        <VisibilitySection me={me} onChange={onChange} />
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

function Banner({ hidden }: { hidden: boolean }) {
  const q = useSearchParams();
  const welcome = q.get("welcome") === "1";
  if (!welcome && !hidden) return null;
  return (
    <output className="flex items-start gap-2.5 rounded-lg bg-muted px-4 py-3 text-sm">
      {hidden ? (
        <>
          <CircleDashed
            size={16}
            className="mt-0.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <span>
            <b className="font-semibold">Your profile is hidden.</b>{" "}
            <span className="text-muted-foreground">
              It's off the board within an hour. Turn on Show me on the board to
              bring it back.
            </span>
          </span>
        </>
      ) : (
        <>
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
        </>
      )}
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

function useSave(onChange: (m: Me) => void) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    field?: string;
  } | null>(null);
  const save = async (patch: Record<string, unknown>) => {
    setBusy(true);
    setResult(null);
    try {
      const r = await api<Me>("/api/me", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      if (r.ok) {
        onChange(r.data);
        setResult({ ok: true, message: "Saved" });
        return true;
      }
      if (r.status === 401) {
        sessionChanged();
        window.location.reload();
      }
      setResult({
        ok: false,
        message: r.data.message ?? "That didn't save. Try again.",
        field: r.data.field,
      });
    } catch {
      setResult({ ok: false, message: "You look offline. Try again." });
    } finally {
      setBusy(false);
    }
    return false;
  };
  return { busy, result, save };
}

function AboutSection({ me, onChange }: { me: Me; onChange: (m: Me) => void }) {
  const [classOf, setClassOf] = useState(me.classOf ? String(me.classOf) : "");
  const [dept, setDept] = useState(me.dept ?? "");
  const { busy, result, save } = useSave(onChange);
  const id = useId();
  const y = classOf ? yearFromClass(Number(classOf)) : null;
  return (
    <Section
      id="about"
      title="About you"
      description="Shown on your profile and used by the board's year and department filters."
      footer={
        <SaveBar
          form={`${id}-about`}
          note="Graduates are listed, never ranked."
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
            {!y
              ? "Sets your year on the board."
              : y.status === "graduate"
                ? "Shows you as a graduate: listed, not ranked."
                : `Shows as ${y.year} year, and moves up each July on its own.`}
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
  onChange: (m: Me) => void;
}) {
  const [linkedin, setLinkedin] = useState(
    me.linkedin?.replace(/^https:\/\/www\./, "") ?? "",
  );
  const { busy, result, save } = useSave(onChange);
  const [lcBusy, setLcBusy] = useState(false);
  const id = useId();
  const removeLc = async () => {
    setLcBusy(true);
    const r = await api("/api/me/leetcode/verify", { method: "DELETE" }).catch(
      () => null,
    );
    setLcBusy(false);
    if (r?.ok)
      onChange({
        ...me,
        leetcode: null,
        leetcodeVerifiedAt: null,
        challenge: null,
      });
  };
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
          icon={<LeetCodeIcon size={15} />}
          action={
            me.leetcode ? (
              <>
                <span className="flex items-center gap-1 text-xs font-medium text-up">
                  <Check size={13} strokeWidth={2.6} aria-hidden /> Verified
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={removeLc}
                  disabled={lcBusy}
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
  onChange: (m: Me) => void;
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
  onChange: (m: Me) => void;
}) {
  const q = useSearchParams();
  const notice = APP_NOTICE[q.get("app") ?? ""];
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    const r = await api("/api/me/app", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (r?.ok) onChange({ ...me, privateVerifiedAt: null });
  };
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
              onClick={remove}
              disabled={busy}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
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

function VisibilitySection({
  me,
  onChange,
}: {
  me: Me;
  onChange: (m: Me) => void;
}) {
  const { busy, result, save } = useSave(onChange);
  const id = useId();
  return (
    <Section
      id="visibility"
      title="Show me on the board"
      description={
        <span id={`${id}-d`}>
          Turn off to take your profile and rank off the site. Your claim stays,
          so you can turn it back on.
          {result && !result.ok && (
            <span className="mt-1 block text-destructive">
              {result.message}
            </span>
          )}
        </span>
      }
      aside={
        <Switch
          checked={!me.hidden}
          disabled={busy}
          onCheckedChange={(on) => save({ hidden: !on })}
          aria-label="Show me on the board"
          aria-describedby={`${id}-d`}
        />
      }
    />
  );
}

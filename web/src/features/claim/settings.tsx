"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PartIcon } from "@/components/pixel/part-icon";
import { SceneCard } from "@/components/pixel/scene-card";
import { PixelSprite } from "@/components/pixel/sprite";
import { Notices, notify } from "@/components/site/notice";
import type { IndexPerson } from "@/lib/claim-index";
import {
  APP_INSTALL_URL,
  classOptions,
  DEPARTMENTS,
  yearFromClass,
} from "@/lib/claims";
import { siteLabel } from "@/lib/format";
import { meQuery, personQuery } from "@/lib/query";
import { syncSession } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ApiError, call, type Me } from "./client";
import { LeetCodeDialog } from "./leetcode-dialog";
import { inputClass, primaryButton, Section, Select } from "./parts";
import { PinsDialog } from "./pins-dialog";
import { UnclaimDialog } from "./unclaim-dialog";
import { useLogOut } from "./use-log-out";
import "./settings.css";

type OnChange = (patch: Partial<Me>) => void;

export function Settings() {
  const client = useQueryClient();
  const router = useRouter();
  const app = useSearchParams().get("app");
  const { data: me, isPending, isFetching, refetch } = useQuery(meQuery);
  // only the name, photo and counts: settings still open when this can't load. The header has asked already (account.tsx)
  const listed = useQuery({
    ...personQuery(me?.personId ?? ""),
    enabled: !!me,
  });
  // signed out here, in another tab, or because the session ran out: the server cleared the cookie, so read it again
  useEffect(() => {
    if (me === null) syncSession();
  }, [me]);
  // merged into what is there now, so two answers arriving together don't undo each other
  const onChange = async (patch: Partial<Me>) => {
    await client.cancelQueries({ queryKey: meQuery.queryKey });
    client.setQueryData(meQuery.queryKey, (old) => old && { ...old, ...patch });
    // pages this tab has already loaded say what they said before
    router.refresh();
  };

  if (isPending || (me && listed.isPending))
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
        <div className="mt-5">
          <button
            type="button"
            className="px-btn"
            disabled={isFetching}
            onClick={() => refetch()}
          >
            Try again
          </button>
        </div>
      </Center>
    );
  if (me === null)
    return (
      <SceneCard scene="river" seed={3}>
        <h1>Manage your profile</h1>
        {app === "signin" && (
          <p role="alert" className="text-destructive">
            {APP_NOTICE.signin!.text}
          </p>
        )}
        <p className="lead">
          Connect your GitHub to edit your profile. If you haven&apos;t claimed
          it yet, or you aren&apos;t on the board, this gets you there too.
        </p>
        <form action="/api/auth/start" method="get">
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
      person={listed.data ?? null}
      unread={listed.isError}
      onChange={onChange}
    />
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <output className="px-plates mx-auto flex min-h-[50vh] max-w-sm flex-col items-center justify-center px-4 text-center">
      {children}
    </output>
  );
}

function Ready({
  me,
  person,
  unread,
  onChange,
}: {
  me: Me;
  person: IndexPerson | null;
  /** whether the board has them couldn't be read, which doesn't make them new */
  unread: boolean;
  onChange: OnChange;
}) {
  const out = useLogOut();
  return (
    <div className="px-wrap px-set px-plates">
      <Notices />
      <header className="head">
        <h1>Your profile</h1>
        <div className="do">
          {(person || unread) && (
            <Link
              href={`/u/${me.personId}`}
              className="px-btn"
              aria-label="View profile"
            >
              <PixelSprite name="user" size={18} />
              <span>
                View<span className="wide-only"> profile</span>
              </span>
            </Link>
          )}
          <button type="button" onClick={() => out.mutate()} className="px-btn">
            <PixelSprite name="logout" size={18} />
            Log out
          </button>
        </div>
        {out.isError && (
          <p role="alert" className="px-msg text-destructive">
            You're still logged in. {out.error.message}
          </p>
        )}
      </header>
      <div className="main">
        {!person && !unread && (
          <output className="note">
            You&apos;re on the board. Your projects, and what you set here, join
            your page in a minute or two.
          </output>
        )}
        <AboutSection me={me} onChange={onChange} />
        <LinksSection me={me} person={person} onChange={onChange} />
        <ProjectsSection me={me} onChange={onChange} />
        <PrivateSection
          me={me}
          person={person}
          unread={unread}
          onChange={onChange}
        />
        <Section
          id="unclaim"
          title="Unclaim and delete"
          description="Signs you out and deletes everything you set here. If you were on the board before, your public GitHub data stays there like everyone else's. If you joined by connecting GitHub, you come off it."
        >
          <div className="px-tiles">
            <Tile
              icon={<PartIcon part="bin" size={24} />}
              title="Give up this profile"
              roomy
              control={<UnclaimDialog />}
            >
              This can't be undone, but you can claim again any time.
            </Tile>
          </div>
        </Section>
      </div>
    </div>
  );
}

/**
 * One setting: what it is, how it stands, and the one thing to do about it. Every setting on the page is one of these,
 * so icons, names and controls keep the same three edges all the way down.
 */
function Tile({
  id,
  icon,
  title,
  htmlFor,
  status,
  children,
  control,
  roomy,
}: {
  /** for a link that leads straight to it */
  id?: string;
  icon: React.ReactNode;
  title: string;
  /** the control's id, when the title is its label */
  htmlFor?: string;
  status?: { on: boolean; text: string };
  children: React.ReactNode;
  control: React.ReactNode;
  /** has more to say than fits beside its button on a phone */
  roomy?: boolean;
}) {
  return (
    <div id={id} className={cn("px-tile", roomy && "roomy")}>
      <span className="ic">{icon}</span>
      <div className="tx">
        <p className="t">
          {htmlFor ? <label htmlFor={htmlFor}>{title}</label> : title}
          {status && (
            <span className={cn("px-pill", status.on ? "on" : "off")}>
              {status.text}
            </span>
          )}
        </p>
        <div className="d">{children}</div>
      </div>
      <div className="ct">{control}</div>
    </div>
  );
}

type Failure = { message: string; field?: string } | null;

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

/** What went wrong with the last save, or that there is something to save. An error stays until the next try. */
function SaveNote({
  id,
  dirty,
  failure,
  rest,
}: {
  id?: string;
  dirty: boolean;
  failure: Failure;
  /** what it says when there is nothing to report */
  rest: string;
}) {
  if (failure)
    return (
      <span id={id} role="alert" className="px-msg text-destructive">
        {failure.message}
      </span>
    );
  return (
    <output id={id} className={cn("px-msg", !dirty && "rest")}>
      {dirty ? "Not saved yet" : rest}
    </output>
  );
}

function useSave(onChange: OnChange) {
  const client = useQueryClient();
  const m = useMutation({
    mutationFn: patchMe,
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
  const failure: Failure = m.error && {
    message: m.error.message,
    field: m.error instanceof ApiError ? m.error.field : undefined,
  };
  const save = (patch: Record<string, unknown>, onSaved?: (me: Me) => void) => {
    if (!m.isPending) m.mutate(patch, { onSuccess: onSaved });
  };
  return { busy: m.isPending, failure, save };
}

/** What is cleared is still in the live release (lib/edits.ts). */
const GOING = "It leaves the site in a minute or two.";

const patchMe = (patch: Record<string, unknown>) =>
  call<Me>("/api/me", { method: "PATCH", body: JSON.stringify(patch) });

/**
 * A choice from a list, saved the moment it is made and said in a notice that can undo it. Picks made while one is on
 * its way wait, and only the last is sent (arrow keys run through a closed list one by one). A pick that couldn't be
 * saved goes back to what is kept, so the list never shows something that isn't true.
 */
function usePick({
  field,
  name,
  saved,
  toValue,
  onChange,
}: {
  field: "classOf" | "dept";
  name: string;
  saved: string;
  toValue: (pick: string) => string | number;
  onChange: OnChange;
}) {
  const client = useQueryClient();
  const [draft, setDraft] = useDraft(saved);
  const wanted = useRef(saved);
  const sending = useRef(false);
  const pick = async (next: string, undoing = false) => {
    setDraft(next);
    wanted.current = next;
    if (sending.current) return;
    sending.current = true;
    const before = saved;
    let kept = saved;
    try {
      while (wanted.current !== kept) {
        const sent = wanted.current;
        const now = await patchMe({ [field]: sent ? toValue(sent) : null });
        await onChange({ [field]: now[field] });
        kept = sent;
      }
      if (kept !== before)
        notify({
          id: field,
          tone: "ok",
          title: undoing
            ? `${name} put back`
            : kept
              ? `${name} saved`
              : `${name} cleared`,
          text: kept ? "It shows on the site now." : GOING,
          action: undoing
            ? undefined
            : { label: "Undo", run: () => again.current(before, true) },
        });
    } catch (e) {
      const lost = wanted.current;
      setDraft(kept);
      if (e instanceof ApiError && e.status === 401)
        client.setQueryData(meQuery.queryKey, null);
      else
        notify({
          id: field,
          tone: "error",
          title: `${name} not saved`,
          text: (e as Error).message,
          action: { label: "Try again", run: () => again.current(lost) },
        });
    } finally {
      sending.current = false;
    }
  };
  // a notice outlives the render it came from, and has to act on what is saved by then
  const again = useRef(pick);
  useEffect(() => {
    again.current = pick;
  });
  return [draft, pick] as const;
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
  const [classOf, pickClass] = usePick({
    field: "classOf",
    name: "Graduating year",
    saved: me.classOf ? String(me.classOf) : "",
    toValue: Number,
    onChange,
  });
  const [dept, pickDept] = usePick({
    field: "dept",
    name: "Department",
    saved: me.dept ?? "",
    toValue: String,
    onChange,
  });
  const id = useId();
  const y = classOf ? yearFromClass(Number(classOf)) : null; // null once the class has finished
  return (
    <Section
      id="about"
      title="About you"
      description="Shown on your profile and used by the board's year and department filters."
    >
      <div className="px-tiles">
        <Tile
          icon={<PartIcon part="cap" size={24} />}
          title="Graduating in"
          htmlFor={`${id}-class`}
          control={
            <Select
              id={`${id}-class`}
              name="classOf"
              value={classOf}
              onChange={(e) => pickClass(e.target.value)}
              aria-describedby={`${id}-year`}
            >
              <option value="">Not set</option>
              {classOptions().map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          }
        >
          <span id={`${id}-year`}>
            {!classOf
              ? "Sets your year on the board."
              : y
                ? `Shows as ${y} year. Moves up each July.`
                : "Your class has finished, so no year is shown."}
          </span>
        </Tile>
        <Tile
          icon={<PartIcon part="book" size={24} />}
          title="Department"
          htmlFor={`${id}-dept`}
          control={
            <Select
              id={`${id}-dept`}
              name="dept"
              value={dept}
              onChange={(e) => pickDept(e.target.value)}
            >
              <option value="">Not set</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          }
        >
          Classmates can filter the board by it.
        </Tile>
      </div>
    </Section>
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
  const { busy, failure, save } = useSave(onChange);
  const id = useId();
  // the button that opened the dialog went with it: Remove stands in its place
  const remove = useRef<HTMLButtonElement>(null);
  // the LeetCode board leads to its tile, which wasn't there yet when the browser looked for it
  useEffect(() => {
    if (location.hash === "#leetcode")
      document.getElementById("leetcode")?.scrollIntoView({ block: "center" });
  }, []);
  const had = useRef(me.leetcode);
  useEffect(() => {
    if (!had.current && me.leetcode && document.activeElement === document.body)
      remove.current?.focus();
    had.current = me.leetcode;
  }, [me.leetcode]);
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
      <div className="px-tiles">
        <Tile
          id="leetcode"
          icon={<PixelSprite name="leetcode" size={24} />}
          title="LeetCode"
          status={
            me.leetcode
              ? { on: true, text: "Verified" }
              : me.challenge?.queued
                ? { on: false, text: "Checking" }
                : { on: false, text: "Not linked" }
          }
          control={
            me.leetcode ? (
              <button
                ref={remove}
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
          {me.leetcode ? (
            <>
              leetcode.com/u/
              <wbr />
              {me.leetcode}
              {/* the score changes with it, so it comes with the next release: until then the page has the old one or none */}
              {person &&
                person.leetcode?.toLowerCase() !==
                  me.leetcode.toLowerCase() && (
                  <p>Your profile shows it in a minute or two.</p>
                )}
            </>
          ) : me.challenge?.queued ? (
            `We'll check ${me.challenge.handle} again in a few minutes.`
          ) : (
            "A one-time code proves it's yours."
          )}
          {removeLc.isError && (
            <p role="alert" className="text-destructive">
              {removeLc.error.message}
            </p>
          )}
        </Tile>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ linkedin: linkedin.trim() || null }, (now) => {
              // show it the way it was kept, unless they have typed on
              setLinkedin((d) =>
                d === linkedin ? linkedinLabel(now.linkedin) : d,
              );
              notify({
                id: "linkedin",
                tone: "ok",
                title: now.linkedin ? "LinkedIn saved" : "LinkedIn removed",
                text: now.linkedin ? "Your profile shows it now." : GOING,
              });
            });
          }}
        >
          <Tile
            icon={<PixelSprite name="linkedin" size={24} />}
            title="LinkedIn"
            htmlFor={`${id}-li`}
            control={
              <>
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
                  aria-invalid={failure?.field === "linkedin"}
                />
                <SaveButton busy={busy} />
              </>
            }
          >
            <SaveNote
              id={`${id}-li-note`}
              dirty={linkedin !== linkedinLabel(me.linkedin)}
              failure={failure}
              rest={me.linkedin ? "On your profile" : "Paste your profile link"}
            />
          </Tile>
        </form>
        <Tile
          icon={<PixelSprite name="globe" size={24} />}
          title="Website"
          control={
            <a
              href="https://github.com/settings/profile"
              rel="noopener noreferrer"
              target="_blank"
              className="px-btn"
              aria-label="Change on GitHub"
            >
              <span>
                Change<span className="wide-only"> on GitHub</span>
              </span>
              <PixelSprite name="external" size={12} />
            </a>
          }
        >
          {person?.website
            ? `${siteLabel(person.website)}, from your GitHub`
            : "Comes from your GitHub profile."}
        </Tile>
      </div>
    </Section>
  );
}

function ProjectsSection({ me, onChange }: { me: Me; onChange: OnChange }) {
  return (
    <Section
      id="projects"
      title="Projects"
      description="The projects on your profile. Picking them changes what people see, not your score."
    >
      <div className="px-tiles">
        <Tile
          icon={<PartIcon part="projects" size={24} />}
          title="Pinned projects"
          status={
            me.pins.length
              ? { on: true, text: `${me.pins.length} pinned` }
              : { on: false, text: "Automatic" }
          }
          control={<PinsDialog me={me} onChange={onChange} />}
        >
          {me.pins.length
            ? me.pins.join(", ")
            : "We show your top three. Pick your own instead."}
        </Tile>
        <Tile
          icon={<PartIcon part="shipping" size={24} />}
          title="On the Projects page"
          roomy
          control={
            <Link href="/projects/new" className="px-btn">
              Add or edit
            </Link>
          }
        >
          Give a project its own page, with pictures and what it does.
        </Tile>
      </div>
    </Section>
  );
}

function PrivateSection({
  me,
  person,
  unread,
  onChange,
}: {
  me: Me;
  person: IndexPerson | null;
  unread: boolean;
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
      <div className="px-tiles">
        <Tile
          icon={<PartIcon part="consistency" size={24} />}
          title="Private weeks"
          status={
            unread
              ? undefined
              : weeks > 0
                ? { on: true, text: "On" }
                : { on: false, text: "None" }
          }
          control={
            <a
              href="https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/showing-your-private-contributions-and-achievements-on-your-profile"
              rel="noopener noreferrer"
              target="_blank"
              className="px-btn"
              aria-label="How to change it: private contributions on GitHub"
            >
              <span>
                How to<span className="wide-only"> change it</span>
              </span>
              <PixelSprite name="external" size={12} />
            </a>
          }
        >
          {unread
            ? "We couldn't load yours just now."
            : weeks > 0
              ? `${weeks} counted this year`
              : "Work in private repos? Turn it on in GitHub."}
        </Tile>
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
    text: "Connected. Your verified weeks show up in a few minutes.",
  },
  mismatch: {
    tone: "error",
    text: "That install isn't on your own GitHub account, so we didn't use it. Install it on your personal account.",
  },
  signin: {
    tone: "error",
    text: "You were signed out, so the app isn't connected yet. Connect GitHub, then choose your repos again.",
  },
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
    <Tile
      roomy
      icon={<PixelSprite name="github" size={24} />}
      title={
        me.privateVerifiedAt
          ? "Private work verified"
          : "Verify private work (optional)"
      }
      control={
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
            : "Your verified weeks show up in a few minutes."
          : "Install the Builders of TIU app on the private repos you choose. Weeks it can confirm count at 75% instead of 25%."}
      </p>
      <p>
        It sees repo names and weekly commit counts, never your code. We keep
        just the weekly totals.
      </p>
      {remove.isError && (
        <p role="alert" className="text-destructive">
          {remove.error.message}
        </p>
      )}
      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={notice.tone === "error" ? "text-destructive" : "text-up"}
        >
          {notice.text}
        </p>
      )}
    </Tile>
  );
}

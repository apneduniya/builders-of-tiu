"use client";

import {
  cleanProject,
  type Field,
  type Problems,
} from "@pipeline/project-schema";
import {
  MOST,
  PROJECT_KINDS,
  type ProjectKind,
  ROLES,
  type Role,
  type Submitted,
  type Tag,
} from "@pipeline/submitted";
import { revalidateLogic, useField, useForm } from "@tanstack/react-form";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useEffect, useId, useRef, useState } from "react";
import { PartMark } from "@/components/pixel/part-mark";
import { SceneCard } from "@/components/pixel/scene-card";
import { PixelSprite } from "@/components/pixel/sprite";
import { ApiError, call } from "@/features/claim/client";
import { inputClass, primaryButton, Select } from "@/features/claim/parts";
import { asset } from "@/lib/base";
import { meQuery, reposQuery, searchQuery } from "@/lib/query";
import { forget, keep, keptKey, withKept } from "./kept";
import { KIND_PART } from "./kind-part";
import { ProjectTile } from "./project-tile";
import { send } from "./shrink";

type Draft = {
  repo: string;
  /** its name on the site: an older one when the repository was renamed since */
  on: string;
  saved: boolean;
  listed: boolean;
  /** the picture we took ourselves, if there is one */
  auto: string | null;
  name: string;
  does: string;
  kind: Tag["kind"] | null;
  tag: string | null;
  live: string;
  about: string | null;
  demo: string | null;
  looking: Role[];
  shots: string[];
};

const mineQuery = queryOptions({
  queryKey: ["my-projects"],
  queryFn: () => call<{ projects: Submitted[] }>("/api/me/projects"),
  retry: false,
});
const draftQuery = (repo: string) =>
  queryOptions({
    queryKey: ["project-draft", repo.toLowerCase()],
    queryFn: () =>
      call<Draft>(`/api/me/projects?repo=${encodeURIComponent(repo)}`),
    // what someone is typing isn't replaced by what GitHub says a minute later
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
  });

const OTHER = "?";
/** owner/name in what someone pasted: any page of a repository on GitHub, or just those two words. */
export const repoIn = (typed: string): string | undefined => {
  const link = typed
    .trim()
    .match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^?#]+)/i)?.[1];
  const [owner = "", name = "", ...more] = (link ?? typed.trim()).split("/");
  const repo = `${owner}/${name.replace(/\.git$/i, "")}`;
  return (link || !more.join("")) && /^[\w-]+\/[\w.-]+$/.test(repo)
    ? repo
    : undefined;
};

/** Add a project, or change one (?repo=owner/name). */
export function ProjectForm() {
  const me = useQuery(meQuery);
  if (me.isPending) return <Waiting>Checking it's you…</Waiting>;
  if (me.data === undefined)
    return (
      <Waiting still>
        We couldn't reach the site.
        <button type="button" className="px-btn" onClick={() => me.refetch()}>
          Try again
        </button>
      </Waiting>
    );
  if (me.data === null)
    return (
      <SceneCard>
        <h1>Add your project</h1>
        <p className="lead">
          Connect your GitHub, so we know which projects are yours. Then pick
          one, and most of its page fills itself in.
        </p>
        <form action="/api/auth/start" method="get">
          <input type="hidden" name="mode" value="signin" />
          <input type="hidden" name="to" value="project" />
          <button type="submit" className={primaryButton}>
            <PixelSprite name="github" size={18} /> Connect GitHub
          </button>
        </form>
      </SceneCard>
    );
  return <Pick login={me.data.login} person={me.data.personId} />;
}

function Waiting({
  children,
  still,
}: {
  children: React.ReactNode;
  still?: boolean;
}) {
  return (
    <output className="px-pf-wait">
      {!still && (
        <LoaderCircle
          size={20}
          className="animate-spin motion-reduce:animate-none"
          aria-hidden
        />
      )}
      {children}
    </output>
  );
}

function Pick({ login, person }: { login: string; person: string }) {
  const [repo, setRepo] = useQueryState("repo", parseAsString);
  const [other, setOther] = useState(false);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState("");
  const repos = useQuery(reposQuery);
  const mine = useQuery(mineQuery);
  const draft = useQuery({ ...draftQuery(repo ?? ""), enabled: !!repo });
  const id = useId();
  // half a page of typing isn't lost to a stray click
  const unsaved = useRef<(() => void) | null>(null);
  const mayLeave = () => {
    if (!unsaved.current) return true;
    if (!window.confirm("Leave without saving your changes?")) return false;
    unsaved.current();
    return true;
  };
  const own = (repos.data?.repos ?? []).map((r) => `${login}/${r.name}`);
  const added = mine.data?.projects ?? [];
  const chosen = other ? OTHER : (repo ?? "");
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  // GitHub may not show it any more: what is on the site can come down all the same
  const up = added.find((p) => !!repo && same(p.repo, repo));

  const find = () => {
    const name = repoIn(typed);
    if (!name) return setWrong("Paste its GitHub link, or type owner/name.");
    setWrong("");
    if (!mayLeave()) return;
    setOther(false);
    void setRepo(name);
  };

  const editing = !!draft.data?.listed;
  return (
    <>
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <h1>{editing ? "Edit your project" : "Add your project"}</h1>
          <p className="px-lede">
            {editing
              ? "What you change shows on its page at once."
              : "Pick a repository and most of this fills itself in. You can change it any time."}
          </p>
        </div>
      </section>
      <div className="px-wrap px-plates px-pf">
        <section className="px-sec px-pf-pick" aria-labelledby={`${id}-repo-h`}>
          <h2 id={`${id}-repo-h`}>Which one?</h2>
          <div className="px-pf-f">
            <label htmlFor={`${id}-repo`}>Repository</label>
            <span className="px-pf-gh">
              <PixelSprite name="github" size={18} />
              <Select
                id={`${id}-repo`}
                value={chosen}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!mayLeave()) return;
                  setOther(v === OTHER);
                  if (v !== OTHER) void setRepo(v || null);
                }}
              >
                <option value="">
                  {repos.isPending ? "Getting yours from GitHub…" : "Pick one"}
                </option>
                {repo && !own.some((n) => same(n, repo)) && (
                  <option value={repo}>{repo}</option>
                )}
                {own.map((n) => (
                  <option key={n} value={repo && same(n, repo) ? repo : n}>
                    {n}
                  </option>
                ))}
                <option value={OTHER}>Another one you worked on</option>
              </Select>
            </span>
            <p className="px-pf-note">
              {repos.isError
                ? "GitHub didn't answer, so your list is missing. You can still type one in."
                : "Public repositories only. A teammate's or an organisation's counts if you have commits in it."}
            </p>
          </div>
          {other && (
            <form
              className="px-pf-f"
              onSubmit={(e) => {
                e.preventDefault();
                find();
              }}
            >
              <label htmlFor={`${id}-other`}>Its GitHub link</label>
              <div className="px-pf-row">
                <span className="px-pf-gh">
                  <PixelSprite name="github" size={18} />
                  <input
                    id={`${id}-other`}
                    className={inputClass}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder="github.com/owner/name"
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={!!wrong || undefined}
                    aria-describedby={wrong ? `${id}-wrong` : undefined}
                  />
                </span>
                <button type="submit" className="px-btn dark">
                  Find it
                </button>
              </div>
              {wrong && (
                <p id={`${id}-wrong`} role="alert" className="px-pf-bad">
                  {wrong}
                </p>
              )}
            </form>
          )}
          {!repo && !other && added.length > 0 && (
            <div className="px-pf-f">
              <p className="px-pf-l">Yours on the site</p>
              <ul className="px-pf-row">
                {added.map((p) => (
                  <li key={p.repo}>
                    <button
                      type="button"
                      className="px-btn"
                      onClick={() => void setRepo(p.repo)}
                    >
                      <PixelSprite name="pencil" size={12} />
                      {p.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        {repo &&
          !other &&
          (draft.isPending ? (
            <Waiting>Reading it on GitHub…</Waiting>
          ) : draft.isError ? (
            <>
              <div className="px-pf-wait">
                <p role="alert">{draft.error.message}</p>
                {(draft.error as ApiError).status !== 404 &&
                  (draft.error as ApiError).status !== 409 && (
                    <button
                      type="button"
                      className="px-btn"
                      onClick={() => draft.refetch()}
                    >
                      Try again
                    </button>
                  )}
              </div>
              {up && <Unread key={up.repo} repo={up.repo} />}
            </>
          ) : (
            <Fill
              key={draft.data.repo}
              draft={draft.data}
              person={person}
              unsaved={unsaved}
              mayLeave={mayLeave}
            />
          ))}
      </div>
    </>
  );
}

/** `gone`: just before the page is left. */
const useTakeDown = (
  repo: string,
  { gone, failed }: { gone?: () => void; failed: (e: Error) => void },
) =>
  useMutation({
    mutationFn: () =>
      call(`/api/me/projects?repo=${encodeURIComponent(repo)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      gone?.();
      location.assign(asset("/projects/"));
    },
    onError: failed,
  });

function TakeDown({
  busy,
  going,
  error,
  onYes,
}: {
  busy: boolean;
  going: boolean;
  error?: string;
  onYes: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  return (
    <section className="px-sec px-pf-down" aria-label="Take it down">
      <h2>Take it down</h2>
      <p className="px-pf-note">
        Its page and its place on Projects go. Your repository and your score
        don't change, and you can add it again.
      </p>
      <div className="px-pf-row">
        {leaving ? (
          <>
            <button
              type="button"
              className="px-btn px-pf-no"
              aria-disabled={busy}
              onClick={() => !busy && onYes()}
            >
              {going ? "Taking it down…" : "Yes, take it down"}
            </button>
            <button
              type="button"
              className="px-btn"
              onClick={() => setLeaving(false)}
            >
              Keep it
            </button>
          </>
        ) : (
          <button
            type="button"
            className="px-btn"
            onClick={() => setLeaving(true)}
          >
            Take it down
          </button>
        )}
      </div>
      {error && (
        <p className="px-pf-bad" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** One of theirs that GitHub doesn't show us: deleted, private, or they are no longer among its contributors. */
function Unread({ repo }: { repo: string }) {
  const client = useQueryClient();
  const remove = useTakeDown(repo, {
    failed: (e) => {
      if (e instanceof ApiError && e.status === 401)
        client.setQueryData(meQuery.queryKey, null);
    },
  });
  return (
    <TakeDown
      busy={remove.isPending}
      going={remove.isPending}
      error={remove.error?.message}
      onYes={() => remove.mutate()}
    />
  );
}

/** Its name, what is wrong with it, how much is used, and the field. */
function F({
  id,
  label,
  used,
  most,
  from,
  error,
  hint,
  group,
  children,
}: {
  id: string;
  label: string;
  used?: number;
  most?: number;
  /** where it was filled in from, until it is changed */
  from?: string | false;
  error?: string;
  hint?: string;
  /** several controls rather than one */
  group?: boolean;
  children: React.ReactNode;
}) {
  const Box = group ? "fieldset" : "div";
  return (
    <Box
      className="px-pf-f"
      id={group ? id : undefined}
      // a legend names its group only as its first child, and here it shares a row
      aria-labelledby={group ? `${id}-l` : undefined}
    >
      <div className="l">
        {group ? (
          <legend id={`${id}-l`}>{label}</legend>
        ) : (
          <label htmlFor={id}>{label}</label>
        )}
        {from && (
          <span className="from">
            <PixelSprite name="check" size={12} />
            {from}
          </span>
        )}
        {most !== undefined && used !== undefined && (
          <small data-over={used > most || undefined}>
            {used} of {most}
          </small>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-bad`} role="alert" className="px-pf-bad">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="px-pf-note">
            {hint}
          </p>
        )
      )}
    </Box>
  );
}

function Fill({
  draft,
  person,
  unsaved,
  mayLeave,
}: {
  draft: Draft;
  person: string;
  /** forgets what was typed; set while there is something to lose */
  unsaved: React.RefObject<(() => void) | null>;
  mayLeave: () => boolean;
}) {
  const client = useQueryClient();
  const id = useId();
  const [first] = useState(() => valuesOf(draft));
  const kept = keptKey(person, draft.on);
  const [start] = useState(() => withKept(kept, first));
  // what only the server can tell, until that field changes: the link doesn't open, someone has this repository
  const [refused, setRefused] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(0);
  const files = useRef<HTMLInputElement>(null);
  const goTo = (field: string | undefined) => {
    const at = document.getElementById(`${id}-${field}`);
    (at?.matches("fieldset")
      ? at.querySelector<HTMLElement>("button, input")
      : at
    )?.focus();
  };
  const form = useForm({
    defaultValues: start,
    // a field is checked when it is left, and as it is typed in once Publish was pressed
    validationLogic: revalidateLogic({
      mode: "blur",
      modeAfterSubmission: "change",
    }),
    validators: { onDynamic: ({ value }) => problems(value) },
    onSubmit: () => {
      if (!busy && !sending) save.mutate();
    },
    onSubmitInvalid: ({ value }) => {
      const errors = problems(value)?.fields ?? {};
      goTo(ORDER.find((k) => errors[k]));
    },
  });
  const fields = {
    name: useField({ form, name: "name" }),
    does: useField({ form, name: "does" }),
    live: useField({ form, name: "live" }),
    kind: useField({ form, name: "kind" }),
    tag: useField({ form, name: "tag" }),
    shots: useField({ form, name: "shots" }),
    about: useField({ form, name: "about" }),
    demo: useField({ form, name: "demo" }),
    looking: useField({ form, name: "looking" }),
  };
  const v = Object.fromEntries(
    ORDER.map((k) => [k, fields[k].state.value]),
  ) as Values;
  const allow = (k: string) =>
    setRefused(({ [k]: _, form: __, ...rest }) => rest);
  const set = <K extends Field>(k: K, x: Values[K]) => {
    (fields[k].handleChange as (x: Values[K]) => void)(x);
    allow(k);
  };
  const dirty = ORDER.some(
    (k) => JSON.stringify(v[k]) !== JSON.stringify(first[k]),
  );
  const tried = form.state.submissionAttempts > 0;
  /** Nothing is said about a field nobody has been to yet. */
  const wrong = (k: Field): string | undefined => {
    const { errors, isBlurred } = fields[k].state.meta;
    return (
      refused[k] ??
      (tried || isBlurred ? String(errors[0] ?? "") || undefined : undefined)
    );
  };
  const aria = (k: Field) => ({
    id: `${id}-${k}`,
    onBlur: fields[k].handleBlur,
    "aria-invalid": !!wrong(k) || undefined,
    "aria-describedby": wrong(k) ? `${id}-${k}-bad` : `${id}-${k}-hint`,
  });
  const fail = (e: Error) => {
    if (e instanceof ApiError && e.status === 401)
      client.setQueryData(meQuery.queryKey, null);
    const field = (e instanceof ApiError && e.field) || "form";
    setRefused((e instanceof ApiError && e.errors) || { [field]: e.message });
    goTo(field);
  };

  const save = useMutation({
    mutationFn: () =>
      call<{ page: string }>(
        "/api/me/projects",
        {
          method: "POST",
          body: JSON.stringify({ ...v, repo: draft.on }),
        },
        { new: !draft.saved },
      ),
    // a whole new page load: this tab may have kept the ones from before
    onSuccess: ({ page }) => {
      saved.current = true;
      forget(kept);
      location.assign(asset(page));
    },
    onError: fail,
  });
  const remove = useTakeDown(draft.on, {
    gone: () => {
      saved.current = true;
      forget(kept);
    },
    failed: fail,
  });

  const saved = useRef(false);
  const stay = useRef(mayLeave);
  stay.current = mayLeave;
  useEffect(() => {
    if (!dirty) return;
    unsaved.current = () => forget(kept);
    const ask = (e: BeforeUnloadEvent) => {
      if (!saved.current) e.preventDefault();
    };
    // the site's own links change the page without the browser asking
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a");
      if (!a?.href || a.target === "_blank" || a.hasAttribute("download"))
        return;
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (new URL(a.href).origin !== location.origin) return; // the browser asks
      if (!saved.current && !stay.current()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener("beforeunload", ask);
    document.addEventListener("click", click, true);
    return () => {
      unsaved.current = null;
      removeEventListener("beforeunload", ask);
      document.removeEventListener("click", click, true);
    };
  }, [dirty, unsaved, kept]);
  // the browser's Back button can't be asked about, so what is here waits for them to come back
  const typed = JSON.stringify(v);
  useEffect(() => {
    if (!saved.current) keep(kept, first, JSON.parse(typed) as Values);
  }, [typed, kept, first]);

  const addShots = async (list: FileList | null) => {
    const room = MOST.shots - v.shots.length - sending;
    const some = [...(list ?? [])].slice(0, room);
    if (files.current) files.current.value = "";
    if (!some.length) return;
    allow("shots");
    // on top of any still on their way
    setSending((n) => n + some.length);
    for (const f of some) {
      try {
        const name = await send(f);
        fields.shots.handleChange((had) => [...had, name]);
      } catch (e) {
        setRefused((r) => ({ ...r, shots: (e as Error).message }));
      }
      setSending((n) => n - 1);
    }
  };

  const search = useQuery(searchQuery);
  const you = search.data?.find((p) => p.id === person);
  const auto = v.shots.length === 0 ? draft.auto : null;
  const left = problems(v)?.fields ?? {};
  // empty is still to do; filled in wrongly is said under the field
  const missing = [
    !v.name.trim() && "a name",
    !v.does.trim() && "what it does",
    !v.live.trim() && "a live link",
    (!v.kind || (v.kind === "other" && !v.tag.trim())) && "what it is for",
  ].filter((x): x is string => !!x);
  const said = refused.form ?? refused.repo;
  const shown = ORDER.filter(wrong).length;
  const busy = save.isPending || remove.isPending;

  return (
    <form
      noValidate
      className="px-pf-fill"
      onSubmit={(e) => {
        e.preventDefault();
        // a chip is never left, so what was said about it before it was picked still stands, and the form would stop there
        void form.validate("submit");
        void form.handleSubmit();
      }}
    >
      <div className="main">
        <section className="px-sec" aria-label="The basics">
          <h2>The basics</h2>
          <F
            id={`${id}-name`}
            label="Name"
            used={v.name.length}
            most={MOST.name}
            from={!draft.saved && v.name === draft.name && "From GitHub"}
            error={wrong("name")}
          >
            <input
              {...aria("name")}
              className={inputClass}
              value={v.name}
              onChange={(e) => set("name", e.target.value)}
              autoComplete="off"
            />
          </F>
          <F
            id={`${id}-does`}
            label="What it does, in one line"
            used={v.does.length}
            most={MOST.does}
            error={wrong("does")}
            hint="Plain words, for someone who has never seen it. Like: Blocks ads and trackers"
          >
            <input
              {...aria("does")}
              className={inputClass}
              value={v.does}
              onChange={(e) => set("does", e.target.value)}
              autoComplete="off"
            />
          </F>
          <F
            id={`${id}-live`}
            label="Live link"
            from={
              !draft.saved &&
              !!draft.live &&
              v.live === draft.live &&
              "From GitHub"
            }
            error={wrong("live")}
            hint="Where people can open it. We check that it does."
          >
            <input
              {...aria("live")}
              className={inputClass}
              type="url"
              inputMode="url"
              value={v.live}
              onChange={(e) => set("live", e.target.value)}
              placeholder="https://"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
          </F>
          <F
            id={`${id}-kind`}
            label="What it is for"
            error={wrong("kind")}
            group
          >
            <div className="px-fd-chips px-pj-chips">
              {(Object.keys(PROJECT_KINDS) as ProjectKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={v.kind === k ? "px-chip on" : "px-chip"}
                  aria-pressed={v.kind === k}
                  onClick={() => set("kind", k)}
                >
                  <PartMark part={KIND_PART[k]} size={18} />
                  {PROJECT_KINDS[k]}
                </button>
              ))}
              <button
                type="button"
                className={v.kind === "other" ? "px-chip on" : "px-chip"}
                aria-pressed={v.kind === "other"}
                aria-expanded={v.kind === "other"}
                onClick={() => {
                  set("kind", "other");
                  // it is there once this is drawn
                  requestAnimationFrame(() =>
                    document.getElementById(`${id}-tag`)?.focus(),
                  );
                }}
              >
                <PartMark part={KIND_PART.other} size={18} />
                Other
              </button>
            </div>
            {v.kind === "other" && (
              <F
                id={`${id}-tag`}
                label="Your own tag"
                used={v.tag.length}
                most={MOST.tag}
                error={wrong("tag")}
                hint="A word or two. Like: Campus life"
              >
                <input
                  {...aria("tag")}
                  className={inputClass}
                  value={v.tag}
                  onChange={(e) => set("tag", e.target.value)}
                  autoComplete="off"
                />
              </F>
            )}
          </F>
          <F
            id={`${id}-shots`}
            label="Pictures"
            used={v.shots.length}
            most={MOST.shots}
            error={wrong("shots")}
            hint={
              v.shots.length
                ? "The first one leads."
                : auto
                  ? "We took this one from your live site. Add your own to use those instead."
                  : "Leave it empty and we take one from your live site, a minute or two after you publish."
            }
            group
          >
            <ul className="px-pf-pics">
              {v.shots.map((s, i) => (
                <li key={s}>
                  {/* biome-ignore lint/performance/noImgElement: already small */}
                  <img src={asset(`/uploads/${s}`)} alt={`Yours, ${i + 1}`} />
                  <span className="do">
                    {i > 0 && (
                      <button
                        type="button"
                        aria-label={`Put picture ${i + 1} first`}
                        onClick={() =>
                          set("shots", [s, ...v.shots.filter((x) => x !== s)])
                        }
                      >
                        <PixelSprite name="arrowLeft" size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove picture ${i + 1}`}
                      onClick={() =>
                        set(
                          "shots",
                          v.shots.filter((x) => x !== s),
                        )
                      }
                    >
                      <PixelSprite name="close" size={12} />
                    </button>
                  </span>
                </li>
              ))}
              {auto && (
                <li>
                  {/* biome-ignore lint/performance/noImgElement: already small */}
                  <img src={asset(`/${auto}`)} alt="Your live site" />
                </li>
              )}
              {v.shots.length + sending < MOST.shots && (
                <li>
                  <label className="add">
                    <PixelSprite name="plus" size={18} />
                    <span>Add</span>
                    <input
                      ref={files}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      onChange={(e) => void addShots(e.target.files)}
                    />
                  </label>
                </li>
              )}
              {sending > 0 && (
                <li>
                  <output className="add">
                    <LoaderCircle
                      size={18}
                      className="animate-spin motion-reduce:animate-none"
                      aria-hidden
                    />
                    <span>Adding…</span>
                  </output>
                </li>
              )}
            </ul>
          </F>
        </section>
        <section className="px-sec" aria-label="Worth adding">
          <h2>Worth adding</h2>
          <F
            id={`${id}-about`}
            label="About"
            used={v.about.length}
            most={MOST.about}
            from={
              !draft.saved &&
              !!draft.about &&
              v.about === draft.about &&
              "From your README"
            }
            error={wrong("about")}
            hint="Who it is for, and what makes it good."
          >
            <textarea
              {...aria("about")}
              className={inputClass}
              rows={5}
              value={v.about}
              onChange={(e) => set("about", e.target.value)}
            />
          </F>
          <F
            id={`${id}-demo`}
            label="Demo video"
            error={wrong("demo")}
            hint="A YouTube or Loom link."
          >
            <input
              {...aria("demo")}
              className={inputClass}
              value={v.demo}
              onChange={(e) => set("demo", e.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
          </F>
          <F
            id={`${id}-looking`}
            label="Looking for people to build with?"
            error={wrong("looking")}
            hint="Shown on its page, with a way to write to you."
            group
          >
            <div className="px-fd-chips px-pj-chips">
              {ROLES.map((r) => {
                const on = v.looking.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    className={on ? "px-chip on" : "px-chip"}
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        "looking",
                        on
                          ? v.looking.filter((x) => x !== r)
                          : [...v.looking, r],
                      )
                    }
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </F>
        </section>
      </div>
      <aside className="px-rail" aria-label="How it will look">
        <section className="px-rcard">
          <h2>How it will look</h2>
          <ul className="px-pf-look" inert>
            <ProjectTile
              under="h3"
              t={{
                page: "/u/you/p/project",
                repo: draft.repo,
                name: v.name || "Its name",
                does: v.does || "What it does, in one line",
                kind: v.kind ?? "tools",
                tag: v.tag,
                shot: v.shots[0]
                  ? `/uploads/${v.shots[0]}`
                  : auto
                    ? `/${auto}`
                    : null,
                stack: [],
                by: {
                  id: person,
                  name: you?.name ?? person,
                  avatar: you?.avatar ?? false,
                  claimed: true,
                  level: you?.level ?? null,
                },
              }}
            />
          </ul>
          <button
            type="submit"
            className={`${primaryButton} px-pf-go`}
            aria-disabled={busy || sending > 0}
          >
            {save.isPending && (
              <LoaderCircle
                size={16}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden
              />
            )}
            {save.isPending
              ? "Checking it…"
              : draft.listed
                ? "Save"
                : "Publish"}
          </button>
          {said ? (
            <p className="px-pf-bad" role="alert">
              {said}
            </p>
          ) : shown > 0 ? (
            <p className="px-pf-bad">
              {shown === 1 ? "One thing" : `${shown} things`} to fix, marked in
              red.
            </p>
          ) : missing.length ? (
            <p className="px-pf-note">Still needs {list(missing)}.</p>
          ) : Object.keys(left).length > 0 ? null : (
            <p className="px-pf-ok">
              <PixelSprite name="check" size={12} />
              Everything needed is here
            </p>
          )}
        </section>
      </aside>
      {draft.listed && (
        <TakeDown
          busy={busy}
          going={remove.isPending}
          onYes={() => remove.mutate()}
        />
      )}
    </form>
  );
}

type Values = ReturnType<typeof valuesOf>;
/** The fields as they stand on the page: the first wrong one gets the cursor. */
const ORDER = [
  "name",
  "does",
  "live",
  "kind",
  "tag",
  "shots",
  "about",
  "demo",
  "looking",
] as const satisfies Field[];
/** The API's own rules (pipeline/src/project-schema.ts), as the form wants them. */
const problems = (value: Values): { fields: Problems } | undefined => {
  const r = cleanProject(value);
  return r.ok ? undefined : { fields: r.errors };
};

/** "a name, a live link and what it is for" */
const list = (all: string[]) =>
  all.length < 2 ? all[0] : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;

const valuesOf = (d: Draft) => ({
  name: d.name,
  does: d.does,
  kind: d.kind,
  tag: d.tag ?? "",
  live: d.live,
  about: d.about ?? "",
  demo: d.demo ?? "",
  looking: d.looking,
  shots: d.shots,
});

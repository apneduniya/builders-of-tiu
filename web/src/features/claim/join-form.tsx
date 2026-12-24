"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { COLLEGE, classOptions, DEPARTMENTS, isTiu } from "@/lib/claims";
import { displayName } from "@/lib/format";
import { claimIndexQuery, joinQuery } from "@/lib/query";
import { ApiError, call } from "./client";
import { CONNECT } from "./connect";
import {
  checkboxClass,
  fieldLabel,
  inputClass,
  primaryButton,
  Select,
  secondaryButton,
} from "./parts";

// Spec screen 3C, right after connecting GitHub: "Found you" for someone the board lists, "Join" for someone it doesn't.
// One press from here and the profile is theirs, so this is the page that says what that means.
export function JoinForm() {
  const client = useQueryClient();
  const { data: who, isPending, isFetching, refetch } = useQuery(joinQuery);
  const [college, setCollege] = useState<string>(COLLEGE);
  const index = useQuery({ ...claimIndexQuery, enabled: !!who?.personId });
  const join = useMutation({
    mutationFn: (form: Record<string, unknown>) =>
      call<{ elsewhere?: string }>("/api/join", {
        method: "POST",
        body: JSON.stringify(form),
      }),
    // a full load, so the header reads the new session with the page
    onSuccess: (r) => {
      if (!r.elsewhere) window.location.assign("/welcome/");
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401)
        client.setQueryData(joinQuery.queryKey, null);
    },
  });
  // stays busy until the next page is here
  const busy = join.isPending || join.isSuccess;
  const err = join.error && {
    message: join.error.message,
    field: join.error instanceof ApiError ? join.error.field : undefined,
  };

  if (isPending || (who?.personId && index.isPending))
    return (
      <output className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle
          size={16}
          className="animate-spin motion-reduce:animate-none"
          aria-hidden
        />{" "}
        Looking for you on the board
      </output>
    );
  // no answer isn't the same as signed out
  if (who === undefined)
    return (
      <>
        <h1>We couldn&apos;t check it&apos;s you</h1>
        <p className="lead">Check your connection and try again.</p>
        <button
          type="button"
          className={secondaryButton}
          disabled={isFetching}
          onClick={() => refetch()}
        >
          Try again
        </button>
      </>
    );
  if (join.data?.elsewhere)
    return (
      <>
        <h1>Saved</h1>
        <p className="lead">
          This board is only for {COLLEGE} students, so you&apos;re not on it.
          If {join.data.elsewhere} gets a board, Adarsh can tell you.
        </p>
        <Link href="/" className={primaryButton}>
          See the board
        </Link>
        <button
          type="button"
          className={`${secondaryButton} mt-3`}
          onClick={() => join.reset()}
        >
          Change my college
        </button>
      </>
    );
  if (who === null)
    return (
      <>
        <h1>Claim your place</h1>
        <p className="lead">
          Connect GitHub and we&apos;ll find you on the board, or add you to it.
        </p>
        <a href={CONNECT} className={primaryButton}>
          <PixelSprite name="github" size={18} />
          Connect GitHub
        </a>
      </>
    );

  const listed = who.personId;
  // an empty field is still being typed, so nothing jumps
  const elsewhere = !listed && !!college.trim() && !isTiu(college);
  const person = listed ? index.data?.people[listed] : undefined;
  const name = person ? displayName(person.name) : who.login;
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    join.mutate({
      classOf: f.get("classOf") ? Number(f.get("classOf")) : null,
      dept: f.get("dept") || null,
      college: listed ? undefined : college,
      tiu: f.get("tiu") === "on",
      adult: f.get("adult") === "on",
    });
  };

  return (
    <>
      <h1>{listed ? "Found you" : "Join the board"}</h1>
      <p className="lead">
        {listed
          ? "This profile matches your GitHub. Make it yours."
          : "You're not on it yet. Tell us where you fit and you're in."}
      </p>
      <div className="px-who">
        <Avatar
          id={listed ?? who.login.toLowerCase()}
          name={name}
          has={!!person?.avatar}
          size={48}
          className="px-av"
        />
        <div className="min-w-0">
          <b>{name}</b>
          <small>
            @{who.login}
            {person?.rank ? ` · #${person.rank} on the GitHub board` : ""}
          </small>
        </div>
      </div>
      <form onSubmit={submit} className="mt-5">
        {!listed && (
          <div className="mb-4">
            <label htmlFor="join-college" className={fieldLabel}>
              College
            </label>
            <input
              id="join-college"
              name="college"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              required
              minLength={2}
              maxLength={80}
              autoComplete="organization"
              className={inputClass}
              aria-invalid={err?.field === "college"}
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="join-classOf" className={fieldLabel}>
              Graduating in
            </label>
            <Select
              id="join-classOf"
              name="classOf"
              required={!listed}
              defaultValue=""
              aria-invalid={err?.field === "classOf"}
            >
              <option value="" disabled={!listed}>
                {listed ? "Add later" : "Choose"}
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
              required={!listed}
              defaultValue=""
              aria-invalid={err?.field === "dept"}
            >
              <option value="" disabled={!listed}>
                {listed ? "Add later" : "Choose"}
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-3">
          {!listed && !elsewhere && (
            <label className="flex min-h-11 items-center gap-2.5 text-[15px]">
              <input
                type="checkbox"
                name="tiu"
                required
                className={checkboxClass}
              />
              I study at Techno India University
            </label>
          )}
          <label className="flex min-h-11 items-center gap-2.5 text-[15px]">
            <input
              type="checkbox"
              name="adult"
              required
              className={checkboxClass}
            />
            I&apos;m 18 or older
          </label>
        </div>
        {err && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {err.message}
          </p>
        )}
        <button type="submit" aria-disabled={busy} className={primaryButton}>
          {busy && (
            <LoaderCircle
              size={16}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden
            />
          )}
          {listed
            ? "Claim my profile"
            : elsewhere
              ? "Save my college"
              : "Join the board"}
        </button>
      </form>
      <p className="px-fine">
        {elsewhere ? (
          <>
            This board is only for {COLLEGE} students. We keep your GitHub
            username, email, year, department and college so Adarsh can tell you
            if your college gets a board. None of it is shown on the site.
          </>
        ) : (
          <>
            {listed
              ? "Your score and rank stay as they are. "
              : "Your public GitHub work, year and department go on the board. "}
            GitHub shared only your username, account ID and email, which only
            Adarsh sees. Your visits here are recorded with your GitHub name.
            You can undo this any time, which deletes your details and email.
          </>
        )}
      </p>
    </>
  );
}

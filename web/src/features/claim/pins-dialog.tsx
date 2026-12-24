"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { notify } from "@/components/site/notice";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MAX_PINS } from "@/lib/claims";
import { nf } from "@/lib/format";
import { meQuery, type OwnRepo, reposQuery } from "@/lib/query";
import { ApiError, call, type Me } from "./client";
import { checkboxClass, inputClass } from "./parts";

type OnChange = (patch: Partial<Me>) => void;

/** Pick the repos a profile shows, as GitHub's own pins work: tick up to six, shown in the order ticked (ADR 0014). */
export function PinsDialog({ me, onChange }: { me: Me; onChange: OnChange }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="px-btn" aria-label="Choose projects">
          Choose
        </button>
      </DialogTrigger>
      <DialogContent className="px-dlg px-plates px-pins gap-0 p-0 sm:max-w-[560px]">
        {/* mounted with the dialog, so each opening starts from what is saved */}
        <Picker me={me} onChange={onChange} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Picker({
  me,
  onChange,
  close,
}: {
  me: Me;
  onChange: OnChange;
  close: () => void;
}) {
  const client = useQueryClient();
  const repos = useQuery(reposQuery);
  const [picks, setPicks] = useState(me.pins);
  const [find, setFind] = useState("");
  const id = useId();
  const save = useMutation({
    mutationFn: (pins: string[]) =>
      call<Me>("/api/me", { method: "PATCH", body: JSON.stringify({ pins }) }),
    onSuccess: ({ pins }) => {
      onChange({ pins });
      close();
      notify({
        id: "pins",
        tone: "ok",
        title: pins.length ? "Projects saved" : "Back to automatic",
        text: "Profile updates within the hour.",
      });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401)
        client.setQueryData(meQuery.queryKey, null);
    },
  });

  // what is pinned now comes first, or it could be a hundred repos down; it stays put while they tick
  const at = (r: OwnRepo) =>
    me.pins.includes(r.name) ? me.pins.indexOf(r.name) : MAX_PINS;
  const all = [...(repos.data?.repos ?? [])].sort((a, b) => at(a) - at(b));
  // a pick whose repo was deleted, renamed or made private is no longer theirs to keep
  const there = new Set(all.map((r) => r.name));
  const kept = repos.data ? picks.filter((n) => there.has(n)) : picks;
  const full = kept.length >= MAX_PINS;
  const words = find.trim().toLowerCase();
  const list = all.filter((r) =>
    `${r.name} ${r.description ?? ""}`.toLowerCase().includes(words),
  );
  const toggle = (name: string) =>
    setPicks(
      kept.includes(name) ? kept.filter((n) => n !== name) : [...kept, name],
    );

  return (
    <>
      <div className="p-6 pb-4">
        <DialogTitle className="px-dlg-t">Choose your projects</DialogTitle>
        <DialogDescription className="mt-2 text-[15px] text-muted-foreground">
          Up to {MAX_PINS} public repos, shown in the order you tick them. With
          none ticked, we show your top three.
        </DialogDescription>
        <label htmlFor={`${id}-find`} className="px-sr">
          Find a repo
        </label>
        <input
          id={`${id}-find`}
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder="Find a repo"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className={inputClass}
        />
      </div>
      <div className="list">
        {repos.isPending ? (
          <output className="say">
            <LoaderCircle
              size={16}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden
            />
            Getting your repos from GitHub…
          </output>
        ) : repos.isError ? (
          <div className="say">
            <p role="alert">{repos.error.message}</p>
            <button
              type="button"
              className="px-btn"
              onClick={() => repos.refetch()}
            >
              Try again
            </button>
          </div>
        ) : list.length === 0 ? (
          <p className="say">
            {all.length
              ? `No repo matches "${find.trim()}".`
              : "No public repos of your own on GitHub yet."}
          </p>
        ) : (
          <ul aria-label="Your repos">
            {list.map((r) => (
              <Choice
                key={r.name}
                repo={r}
                place={kept.indexOf(r.name) + 1}
                full={full}
                toggle={() => toggle(r.name)}
              />
            ))}
          </ul>
        )}
      </div>
      <div className="foot">
        <output>
          {kept.length} of {MAX_PINS} picked
          {full && <span>. Untick one to swap it.</span>}
        </output>
        {save.isError && (
          <p role="alert" className="text-destructive">
            {save.error.message}
          </p>
        )}
        <div className="do">
          <button type="button" className="px-btn" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="px-btn dark"
            onClick={() => save.mutate(kept)}
            disabled={!repos.data || save.isPending}
          >
            Save
          </button>
        </div>
      </div>
    </>
  );
}

function Choice({
  repo: r,
  place,
  full,
  toggle,
}: {
  repo: OwnRepo;
  /** 1 for the first pick; 0 when not picked */
  place: number;
  full: boolean;
  toggle: () => void;
}) {
  return (
    <li>
      <label>
        <input
          type="checkbox"
          className={checkboxClass}
          checked={place > 0}
          disabled={full && !place}
          onChange={toggle}
          aria-label={r.name}
        />
        <span className="tx">
          <b>{r.name}</b>
          {r.description && <span className="d">{r.description}</span>}
        </span>
        {r.stars > 0 && (
          <span className="stars">
            <PixelSprite name="star" size={12} />
            {nf.format(r.stars)}
            <span className="px-sr">{r.stars === 1 ? "star" : "stars"}</span>
          </span>
        )}
        {place > 0 && (
          <span className="place">
            <span className="px-sr">Shown at place </span>
            {place}
          </span>
        )}
      </label>
    </li>
  );
}

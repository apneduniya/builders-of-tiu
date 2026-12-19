"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { asset } from "@/lib/base";
import type { SearchEntry } from "@/lib/types";

let cache: Promise<SearchEntry[]> | null = null;
export const loadIndex = () =>
  (cache ??= fetch(asset("/search-index.json")).then((r) =>
    r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
  ));

export default function SearchDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const [index, setIndex] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open || index) return;
    loadIndex().then(setIndex, () => {
      cache = null;
      setFailed(true);
    });
  }, [open, index]);
  const router = useRouter();

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Find a student"
      description="Search by name, GitHub or LeetCode username"
    >
      <Command
        filter={(value, search) => {
          const v = value.toLowerCase();
          const terms = search.toLowerCase().trim().split(/\s+/);
          return terms.every((t) => v.includes(t))
            ? v.startsWith(terms[0] ?? "")
              ? 1
              : 0.6
            : 0;
        }}
      >
        <CommandInput placeholder="Your name, GitHub or LeetCode username" />
        <CommandList className="max-h-[min(60vh,420px)]">
          {!index ? (
            <output className="block px-3 py-8 text-center text-sm text-muted-foreground">
              {failed
                ? "Couldn't load the list. Check your connection and try again."
                : "Loading everyone…"}
            </output>
          ) : (
            <CommandEmpty>
              Nobody by that name yet. The board lists TIU students whose GitHub
              or LeetCode says Techno India University.
            </CommandEmpty>
          )}
          <CommandGroup heading={index ? `${index.length} people` : undefined}>
            {(index ?? []).map((p) => (
              <CommandItem
                key={p.id}
                value={`${p.name} ${p.github ?? ""} ${p.leetcode ?? ""}`}
                onSelect={() => {
                  setOpen(false);
                  router.push(`/u/${p.id}`);
                }}
                className="gap-3 py-2"
              >
                <Avatar id={p.id} name={p.name} has={p.avatar} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {p.name}
                  </span>
                  <span className="block truncate text-xs text-faint">
                    @{p.github ?? p.leetcode}
                  </span>
                </span>
                <span className="flex items-center gap-3 font-mono text-xs text-muted-foreground tabular-nums">
                  {p.graduate ? (
                    <span className="font-sans">Graduate</span>
                  ) : (
                    <>
                      {p.gh != null && (
                        <span className="flex items-center gap-1">
                          <PixelSprite
                            name="github"
                            size={12}
                            label="GitHub rank"
                          />
                          #{p.gh}
                        </span>
                      )}
                      {p.lc != null && (
                        <span className="flex items-center gap-1">
                          <PixelSprite
                            name="leetcode"
                            size={12}
                            label="LeetCode rank"
                          />
                          #{p.lc}
                        </span>
                      )}
                    </>
                  )}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

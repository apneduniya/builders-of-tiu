import { BadgeCheck } from "lucide-react";

/** Quiet ink label beside a claimed profile's name. Ink only, so unclaimed people don't look lesser. */
export function ClaimedLabel() {
  return (
    <span
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-foreground/[0.06] pr-2 pl-1.5 text-xs font-medium tracking-normal text-foreground"
      title="The owner signed in with GitHub and claimed this profile"
    >
      <BadgeCheck size={14} aria-hidden />
      Claimed
    </span>
  );
}

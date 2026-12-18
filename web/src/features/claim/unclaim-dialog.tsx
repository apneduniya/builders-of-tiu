"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { sessionChanged } from "@/hooks/use-session";
import { api } from "./client";
import { HoldButton } from "./hold-button";

// Spec dialog 5B: hold to confirm, and point to the visibility switch for people who only want off the board.
export function UnclaimDialog() {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unclaim = async () => {
    setBusy(true);
    setErr(null);
    const r = await api("/api/me/unclaim", { method: "POST" }).catch(
      () => null,
    );
    if (r?.ok) {
      sessionChanged();
      window.location.assign("/");
      return;
    }
    setBusy(false);
    setErr(r?.data.message ?? "You look offline. Try again.");
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-destructive/35 text-destructive hover:bg-destructive/5 hover:text-destructive"
        >
          Unclaim profile
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[520px]">
        <div className="p-6">
          <DialogTitle className="text-lg font-semibold tracking-[-0.025em]">
            Unclaim your profile?
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm text-muted-foreground">
            This deletes your year, department, links and settings, and signs
            you out. Your public GitHub data stays on the board, as it does for
            every TIU student.
          </DialogDescription>
          <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            Want to be off the board instead? Turn off{" "}
            <b className="font-medium text-foreground">Show me on the board</b>.
            That keeps your claim.
          </p>
          {err && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {err}
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/45 px-6 py-3.5 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="outline" className="h-9 rounded-xl">
              Keep my claim
            </Button>
          </DialogClose>
          <HoldButton
            onConfirm={unclaim}
            disabled={busy}
            className="rounded-xl"
          >
            {busy ? "Unclaiming…" : "Hold to unclaim"}
          </HoldButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

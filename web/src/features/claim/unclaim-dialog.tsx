"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { syncSession } from "@/lib/store";
import { call } from "./client";
import { HoldButton } from "./hold-button";

const leave = () => {
  syncSession();
  window.location.assign("/");
};

// Spec dialog 5B: hold to confirm, so a stray tap can't unclaim.
export function UnclaimDialog() {
  const unclaim = useMutation({
    mutationFn: () =>
      call<{ appLeft?: boolean }>("/api/me/unclaim", { method: "POST" }),
    onSuccess: ({ appLeft }) => {
      if (!appLeft) leave();
    },
  });
  // stays busy after success, while the home page loads
  const busy = unclaim.isPending || unclaim.isSuccess;
  return (
    <Dialog onOpenChange={(open) => !open && unclaim.data && leave()}>
      <DialogTrigger asChild>
        <button type="button" className="px-btn danger">
          Unclaim profile
        </button>
      </DialogTrigger>
      <DialogContent className="px-dlg px-plates gap-0 p-0 sm:max-w-[520px]">
        <div className="p-6">
          <DialogTitle className="px-dlg-t">Unclaim your profile?</DialogTitle>
          <DialogDescription className="mt-2 text-[15px] text-muted-foreground">
            This deletes your year, department, links, email and settings, and
            signs you out. If you were on the board before you connected GitHub,
            your public GitHub data stays there. If you joined by connecting,
            you come off it.
          </DialogDescription>
          {unclaim.isError && (
            <p role="alert" className="mt-3 text-[14.5px] text-destructive">
              {unclaim.error.message}
            </p>
          )}
          {unclaim.data?.appLeft && (
            <p role="alert" className="mt-3 text-[14.5px] text-destructive">
              Unclaimed, but GitHub didn&apos;t answer.{" "}
              <a
                href="https://github.com/settings/installations"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Remove the app on GitHub
                <span className="px-sr"> (opens in a new tab)</span>
              </a>
              .
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 px-6 pb-6 sm:flex-row sm:justify-end">
          {unclaim.data?.appLeft ? (
            <button type="button" className="px-btn" onClick={leave}>
              Done
            </button>
          ) : (
            <>
              <DialogClose asChild>
                <button type="button" className="px-btn">
                  Keep my claim
                </button>
              </DialogClose>
              <HoldButton onConfirm={() => unclaim.mutate()} disabled={busy}>
                {busy ? "Unclaiming…" : "Hold to unclaim"}
              </HoldButton>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

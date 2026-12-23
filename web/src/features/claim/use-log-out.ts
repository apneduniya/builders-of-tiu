"use client";

import { useMutation } from "@tanstack/react-query";
import { syncSession } from "@/lib/store";
import { call } from "./client";

/** Logs out on the server, then opens the board afresh, so nothing of the owner's stays in memory. */
export const useLogOut = () =>
  useMutation({
    mutationFn: () => call("/api/auth/signout", { method: "POST" }),
    onSuccess: () => {
      syncSession();
      window.location.assign("/");
    },
  });

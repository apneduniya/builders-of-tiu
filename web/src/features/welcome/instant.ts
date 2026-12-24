"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Instant } from "@/features/claim/client";
import { meQuery } from "@/lib/query";

/** How long to keep asking. Most people take a few seconds; an account with hundreds of repos can take over a minute. */
const PATIENCE = 4 * 60_000;

/**
 * The signed-in person's score, worked out within seconds of joining (pipeline/src/instant.ts), for as long as the
 * published board doesn't have them. `waiting` until it arrives; null when there is none to wait for.
 */
export function useInstant(needed: boolean): {
  instant: Instant | null;
  waiting: boolean;
} {
  const [since] = useState(() => Date.now());
  const { data: me } = useQuery({
    ...meQuery,
    enabled: needed,
    refetchInterval: (q) =>
      needed &&
      q.state.data?.instant === "waiting" &&
      Date.now() - since < PATIENCE
        ? 2_000
        : false,
  });
  const got = needed ? me?.instant : null;
  return {
    instant: got && got !== "waiting" ? got : null,
    waiting: got === "waiting" && Date.now() - since < PATIENCE,
  };
}

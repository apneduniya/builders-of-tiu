"use client";

import { useDevice } from "@/lib/store";
import { useSessionId } from "./use-session";

/** "You": the signed-in owner when there is one, else the profile picked with "This is me" on this device. */
export function useMe() {
  const signedIn = useSessionId();
  const picked = useDevice((s) => s.picked);
  return signedIn ?? picked;
}

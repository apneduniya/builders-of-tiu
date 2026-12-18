"use client";

import { useSyncExternalStore } from "react";
import { useSessionId } from "./use-session";

// "This is me" is stored only in this browser. Nothing leaves the device.
const KEY = "standings:me";
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setMe(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {}
  for (const l of listeners) l();
}

/** "You": the signed-in owner when there is one, else the profile picked with "This is me" on this device. */
export function useMe() {
  const signedIn = useSessionId();
  const local = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => e.key === KEY && cb();
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => null,
  );
  return signedIn ?? local;
}

"use client";

import { useSyncExternalStore } from "react";

// The claim API sets a readable `bt_in` cookie with the signed-in owner's profile id (a public id, never a secret).
// The real session is an HttpOnly cookie the page can't read.
const listeners = new Set<() => void>();

function read(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)bt_in=([^;]+)/);
  return m ? decodeURIComponent(m[1]!) : null;
}

/** Call after signing out or unclaiming so every "you" marker updates at once. */
export function sessionChanged() {
  for (const l of listeners) l();
}

export function useSessionId(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("focus", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("focus", cb);
      };
    },
    read,
    () => null,
  );
}

"use client";

import { useEffect } from "react";

// React Grab (react-grab.com): hover any element, press Ctrl/Cmd+C, paste the context as a design comment.
// Only in `next dev` and in preview builds made with NEXT_PUBLIC_GRAB=1; never in the production deploy.
export function Grab() {
  useEffect(() => {
    if (
      process.env.NODE_ENV === "development" ||
      process.env.NEXT_PUBLIC_GRAB === "1"
    )
      void import("react-grab");
  }, []);
  return null;
}

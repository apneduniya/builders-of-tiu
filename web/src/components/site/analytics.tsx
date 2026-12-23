"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cleanUrl, onLiveSite, PRIVATE_PAGES } from "@/lib/analytics";
import { BASE } from "@/lib/base";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const live = () =>
  onLiveSite(window.location.origin, process.env.NEXT_PUBLIC_SITE_URL);

let started = false;
/** PostHog without cookies, storage, recordings or named people (THREAT-MODEL.md 3e), sent through our own address. */
async function startPostHog(key: string) {
  if (started) return;
  started = true;
  const { default: posthog } = await import("posthog-js");
  posthog.init(key, {
    api_host: `${window.location.origin}/api/p`,
    ui_host: "https://us.posthog.com",
    cookieless_mode: "always",
    person_profiles: "never",
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: { url_ignorelist: [PRIVATE_PAGES] },
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    before_send: (e) => {
      if (!e) return e;
      for (const k of ["$current_url", "$referrer", "$initial_current_url"])
        if (typeof e.properties[k] === "string")
          e.properties[k] = cleanUrl(e.properties[k]);
      return e;
    },
  });
}

/** Counts visits on the published site, after the page has loaded and never in its way. */
export function Analytics() {
  const path = usePathname();

  useEffect(() => {
    if (!live()) return;
    void fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: path.replace(BASE, "") || "/" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [path]);

  useEffect(() => {
    if (!KEY || !live()) return;
    const t = setTimeout(() => {
      startPostHog(KEY).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  return null;
}

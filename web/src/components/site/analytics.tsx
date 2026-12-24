"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cleanUrl, onLiveSite } from "@/lib/analytics";
import { BASE } from "@/lib/base";
import { usePage } from "@/lib/store";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const live = () =>
  onLiveSite(window.location.origin, process.env.NEXT_PUBLIC_SITE_URL);

type PostHog = typeof import("posthog-js").default;

/**
 * PostHog for every visit (ADR 0013): pages, clicks, scroll depth, heatmaps and a recording, sent through our own
 * address. No cookie: the browser is remembered in its storage. What people type is never recorded.
 */
async function startPostHog(key: string): Promise<PostHog> {
  // these two put themselves where posthog-js looks, so it never fetches a script from elsewhere
  const [{ default: posthog }] = await Promise.all([
    import("posthog-js"),
    import("posthog-js/dist/posthog-recorder"),
    import("posthog-js/dist/dead-clicks-autocapture"),
  ]);
  posthog.init(key, {
    api_host: `${window.location.origin}/api/p`,
    ui_host: "https://us.posthog.com",
    persistence: "localStorage",
    person_profiles: "always",
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: true,
    capture_heatmaps: true,
    capture_dead_clicks: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "code", // the one-time LeetCode code
      maskCapturedNetworkRequestFn: (r) => ({
        ...r,
        name: r.name && cleanUrl(r.name),
      }),
    },
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_feature_flags: true,
    before_send: (e) => {
      if (!e) return e;
      for (const k of ["$current_url", "$referrer", "$initial_current_url"])
        if (typeof e.properties[k] === "string")
          e.properties[k] = cleanUrl(e.properties[k]);
      return e;
    },
  });
  return posthog;
}

/** Visits carry the GitHub name of whoever is signed in; signing out starts a new, nameless visitor. */
function nameVisitor(posthog: PostHog, session: string | null) {
  const named = posthog.get_property("$user_id") as string | undefined;
  if (named && named !== session) posthog.reset();
  if (session && named !== session)
    posthog.identify(session, { name: session, github: session });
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
    let off = () => {};
    let gone = false;
    const t = setTimeout(() => {
      startPostHog(KEY)
        .then((posthog) => {
          if (gone) return;
          nameVisitor(posthog, usePage.getState().session);
          off = usePage.subscribe((s, was) => {
            if (s.session !== was.session) nameVisitor(posthog, s.session);
          });
        })
        .catch(() => undefined);
    }, 1500);
    return () => {
      gone = true;
      clearTimeout(t);
      off();
    };
  }, []);

  return null;
}

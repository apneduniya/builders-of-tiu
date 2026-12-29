"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cleanEvent, cleanUrl, onLiveSite } from "@/lib/analytics";
import { BASE } from "@/lib/base";
import { idle, touched, untouched } from "@/lib/quiet";
import { usePage } from "@/lib/store";
import { trackWith } from "@/lib/track";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const live = () =>
  onLiveSite(window.location.origin, process.env.NEXT_PUBLIC_SITE_URL);

type PostHog = typeof import("posthog-js/dist/module.slim").default;

/**
 * PostHog for every visit (ADR 0013): pages, clicks, scroll depth, heatmaps and a recording, sent through our own
 * address. No cookie: the browser is remembered in its storage. What people type is never recorded.
 *
 * It comes in steps, because all at once it froze a mid-range phone for two seconds just as people start to scroll:
 * the code, then the start (pages and clicks count from here), and the recorder last (startRecording).
 */
async function startPostHog(key: string): Promise<PostHog> {
  // the last two put themselves where posthog-js looks, so it never fetches a script from elsewhere
  const [{ default: posthog }, { parts }] = await Promise.all([
    import("posthog-js/dist/module.slim"),
    import("@/lib/posthog-parts"),
    import("posthog-js/dist/dead-clicks-autocapture"),
    import("posthog-js/dist/web-vitals"),
  ]);
  await idle();
  posthog.init(key, {
    __extensionClasses: parts,
    api_host: `${window.location.origin}/api/p`,
    ui_host: "https://us.posthog.com",
    persistence: "localStorage",
    person_profiles: "always",
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: true,
    capture_heatmaps: true,
    capture_dead_clicks: true,
    // how fast the page came, answered and held still; the browser kept what happened before we asked
    // (which element it was takes a script twice the size, and the recording shows it)
    capture_performance: { web_vitals: true, web_vitals_attribution: false },
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    disable_session_recording: true, // until startRecording
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "code", // the one-time LeetCode code
      // the board's rows after the first 50 are an empty box in the replay: copying hundreds as they come froze a phone for
      // over a second. Clicks on them still count
      blockSelector: "#board-more",
      maskCapturedNetworkRequestFn: (r) => ({
        ...r,
        name: r.name && cleanUrl(r.name),
      }),
    },
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_feature_flags: true,
    before_send: (e) => e && cleanEvent(e),
  });
  return posthog;
}

/**
 * The recorder first copies the whole page, which stops everything else for a moment. So it starts at the first pause
 * after someone touches the page, and by itself only on a page nobody has touched for a while: a still picture.
 */
async function startRecording(
  posthog: PostHog,
  touch: Promise<void>,
  gone: () => boolean,
) {
  await Promise.race([
    touch,
    new Promise((r) => setTimeout(r, RECORD_ANYWAY_MS)),
  ]);
  await import("posthog-js/dist/posthog-recorder");
  await untouched(300, 2000);
  await idle(500);
  if (!gone()) posthog.startSessionRecording();
}
const RECORD_ANYWAY_MS = 4000;

/** Errors from before PostHog runs, a few at most: a page that breaks as it starts is the one we most need to hear of. */
function earlyErrors() {
  const seen: unknown[] = [];
  const keep = (e: ErrorEvent | PromiseRejectionEvent) => {
    const what = "reason" in e ? e.reason : e.error;
    if (what && seen.length < 5) seen.push(what);
  };
  window.addEventListener("error", keep);
  window.addEventListener("unhandledrejection", keep);
  return () => {
    window.removeEventListener("error", keep);
    window.removeEventListener("unhandledrejection", keep);
    return seen.splice(0);
  };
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
    const touch = touched();
    const early = earlyErrors();
    const t = setTimeout(() => {
      startPostHog(KEY)
        .then((posthog) => {
          const errors = early();
          if (gone) return;
          nameVisitor(posthog, usePage.getState().session);
          for (const e of errors) posthog.captureException(e);
          trackWith((name, facts, at) =>
            posthog.capture(name, facts, { timestamp: at }),
          );
          off = usePage.subscribe((s, was) => {
            if (s.session !== was.session) nameVisitor(posthog, s.session);
          });
          return startRecording(posthog, touch, () => gone);
        })
        .catch(() => undefined);
    }, 1500);
    return () => {
      gone = true;
      clearTimeout(t);
      early();
      off();
    };
  }, []);

  return null;
}

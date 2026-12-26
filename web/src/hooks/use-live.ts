"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { versionQuery } from "@/lib/query";

/** On only where the site runs with its Worker (scripts/worker-build.sh); elsewhere nobody answers. */
const ON = process.env.NEXT_PUBLIC_LIVE === "1";
const AWAY = 60_000;
const PING = 50_000;

/**
 * Hears about a new release the moment it is live (server/live.ts), and hands it to the version query, which
 * components/site/freshness.tsx acts on. A tab nobody looks at stops listening after a minute and catches up on return.
 * If the line can't be opened, the version query still asks every five minutes.
 */
export function useLive(own: string) {
  const client = useQueryClient();
  // the page's own release changes as it catches up; the line stays open
  const { queryKey } = versionQuery(own);
  const key = queryKey[0];
  useEffect(() => {
    if (!ON) return;
    let ws: WebSocket | null = null;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    let ping: ReturnType<typeof setInterval> | undefined;

    const open = () => {
      if (ws || document.hidden) return;
      const line = new WebSocket(
        `${location.origin.replace(/^http/, "ws")}/api/live`,
      );
      ws = line;
      line.onopen = () => {
        tries = 0;
        ping = setInterval(() => line.send("ping"), PING);
      };
      line.onmessage = (e) => {
        if (e.data === "pong") return;
        try {
          const { version } = JSON.parse(e.data) as { version?: unknown };
          if (typeof version === "string") client.setQueryData([key], version);
        } catch {}
      };
      line.onclose = () => {
        clearInterval(ping);
        if (ws !== line) return;
        ws = null;
        // everyone loses the line at once when the site is deployed, so they don't all come back at once
        const wait = Math.min(60_000, 1_000 * 2 ** tries++);
        timer = setTimeout(open, wait / 2 + Math.random() * wait);
      };
    };
    const close = () => {
      const line = ws;
      ws = null;
      clearTimeout(timer);
      line?.close();
    };
    const seen = () => {
      clearTimeout(leaving);
      if (document.hidden) leaving = setTimeout(close, AWAY);
      else {
        clearTimeout(timer);
        open();
      }
    };
    // after the page has settled: listening is never why it loads slower
    timer = setTimeout(open, 2_000);
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      clearTimeout(leaving);
      close();
    };
  }, [client, key]);
}

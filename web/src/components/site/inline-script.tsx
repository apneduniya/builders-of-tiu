"use client";

/**
 * A script that runs while the server's HTML is parsed, before React. When React builds the page in the browser instead
 * (arriving by a link), a script never runs and React logs an error about it, so there it's an inert text block and
 * the component beside it does the work. Only for our own fixed code, never anything a user typed.
 */
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      // the type differs on purpose; hydration keeps the server's
      suppressHydrationWarning
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own code, no user input
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}

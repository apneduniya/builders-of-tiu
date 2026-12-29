"use client";

import { Toaster, toast } from "sonner";
import { PixelSprite } from "@/components/pixel/sprite";
import "./notice.css";

type Notice = {
  /** one notice per thing: the next one about it takes its place instead of piling up */
  id: string;
  /** "ask": something is needed from them first */
  tone: "ok" | "error" | "ask";
  title: string;
  text: string;
  action?: { label: string; run: () => void };
};

// Sonner drops a notice that reuses the id of one just dismissed, so each gets its own and the one before it is closed
const showing = new Map<string, string | number>();

/** Says what just happened, on the header's own plate, at the foot of the window. Needs <Notices /> on the page. */
export function notify({ id, tone, title, text, action }: Notice) {
  const before = showing.get(id);
  if (before !== undefined) toast.dismiss(before);
  const now = toast.custom(
    (key) => (
      <div className="px-notice" data-tone={tone}>
        <span className="mark">
          <PixelSprite
            name={
              ({ ok: "check", error: "alert", ask: "github" } as const)[tone]
            }
            size={24}
          />
        </span>
        <div className="say">
          <b>{title}</b>
          <span>{text}</span>
        </div>
        {action && (
          <button
            type="button"
            onClick={() => {
              toast.dismiss(key);
              action.run();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
    ),
    // longer when there is something to decide
    { duration: tone === "error" ? 10_000 : action ? 7000 : 4000 },
  );
  showing.set(id, now);
}

export function Notices() {
  return (
    <Toaster
      position="bottom-right"
      offset={24}
      mobileOffset={16}
      gap={12}
      containerAriaLabel="Notices"
    />
  );
}

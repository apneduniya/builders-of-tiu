"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const HOLD_MS = 1200;

/**
 * Press and hold to confirm a destructive action (unclaim). Pointer or keyboard (Space/Enter) both work;
 * letting go early cancels. The fill shows progress; under reduced motion it still fills, without easing.
 */
export function HoldButton({
  children,
  onConfirm,
  disabled,
  className,
}: {
  children: React.ReactNode;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, HOLD_MS);
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      disabled={disabled}
      aria-describedby="hold-hint"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && stop()}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        "relative inline-flex h-9 touch-none items-center justify-center overflow-hidden rounded-lg border border-destructive/35 bg-card px-4 text-sm font-medium text-destructive select-none outline-none hover:bg-destructive/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-destructive/12"
        style={{
          width: holding ? "100%" : "0%",
          transition: holding
            ? `width ${HOLD_MS}ms linear`
            : "width 150ms ease-out",
        }}
      />
      <span className="relative">{children}</span>
      <span id="hold-hint" className="sr-only">
        Press and hold for a second to confirm
      </span>
    </button>
  );
}

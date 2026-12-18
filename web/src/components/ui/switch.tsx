"use client";

import { cn } from "@/lib/utils";

/** On/off switch (role="switch"): ink track when on, strong-rule track when off. Always give it a label. */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "onChange"> & {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50",
        checked ? "bg-foreground" : "bg-line-2",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "size-4 rounded-full bg-card shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform duration-150 ease-out motion-reduce:transition-none",
          checked && "translate-x-4",
        )}
      />
    </button>
  );
}

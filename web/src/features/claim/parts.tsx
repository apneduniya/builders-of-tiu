import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** One line of an explanatory list: faint 15px icon, 13px text, optional quieter tail. */
export function Point({
  icon: Icon,
  children,
  note,
}: {
  icon: React.ComponentType<{
    size?: number;
    className?: string;
    "aria-hidden"?: boolean;
  }>;
  children: React.ReactNode;
  note?: string;
}) {
  return (
    <li className="flex gap-3 text-sm leading-normal">
      <Icon size={15} aria-hidden className="mt-0.5 shrink-0 text-faint" />
      <span>
        {children}
        {note && <span className="text-muted-foreground"> {note}</span>}
      </span>
    </li>
  );
}

/** Settings section: white card, title, explainer, body, optional footer bar holding the action. */
export function Section({
  id,
  title,
  description,
  children,
  footer,
  tone,
  aside,
}: {
  id?: string;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  tone?: "danger";
  aside?: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn(
        "scroll-mt-24 overflow-hidden rounded-2xl border",
        tone === "danger" ? "border-destructive/30" : "border-[var(--px-line)]",
      )}
    >
      <div className="flex items-start gap-6 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <h2
            id={id ? `${id}-title` : undefined}
            className="font-heading text-[22px] font-semibold tracking-[-0.03em]"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 max-w-[58ch] text-sm text-muted-foreground">
              {description}
            </p>
          )}
          {children}
        </div>
        {aside && <div className="mt-1 shrink-0">{aside}</div>}
      </div>
      {footer && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 px-5 pb-5 font-mono text-xs text-faint sm:px-6",
          )}
        >
          {footer}
        </div>
      )}
    </section>
  );
}

export const fieldLabel =
  "mb-1.5 block text-xs font-medium text-muted-foreground";
const selectClass =
  "h-9 w-full appearance-none rounded-lg border border-line-2 bg-card pr-9 pl-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";

/** Native select (fast, accessible, the phone's own picker) styled as the site's field, with a chevron. */
export function Select(props: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select {...props} className={cn(selectClass, props.className)} />
      <ChevronDown
        size={14}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-faint"
      />
    </span>
  );
}
export const inputClass =
  "h-9 w-full rounded-lg border border-line-2 bg-card px-3 text-sm text-foreground outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";
export const checkboxClass = "size-5 shrink-0 accent-foreground";
export const primaryButton = "px-btn dark wide";
export const secondaryButton = "px-btn wide";

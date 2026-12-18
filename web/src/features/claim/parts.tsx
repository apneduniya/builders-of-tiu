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
        "scroll-mt-24 overflow-hidden rounded-2xl border bg-card",
        tone === "danger" ? "border-destructive/25" : "border-border",
      )}
    >
      <div className="flex items-start gap-6 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <h2
            id={id ? `${id}-title` : undefined}
            className="text-lg font-semibold tracking-[-0.02em]"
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
            "flex flex-wrap items-center gap-3 border-t px-5 py-3 text-xs sm:px-6",
            tone === "danger"
              ? "border-destructive/20 bg-destructive/[0.04] text-muted-foreground"
              : "border-border bg-muted/45 text-faint",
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
export const selectClass =
  "h-9 w-full appearance-none rounded-xl border border-line-2 bg-card bg-[length:14px] bg-[right_12px_center] bg-no-repeat pr-9 pl-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23737373' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]";
export const inputClass =
  "h-9 w-full rounded-xl border border-line-2 bg-card px-3 text-sm text-foreground outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";
export const checkboxClass = "size-4 shrink-0 rounded accent-foreground";
export const primaryButton =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-medium text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60";
export const secondaryButton =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

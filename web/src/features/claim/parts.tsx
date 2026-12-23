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

/** Settings section: the site's open section, an ink rule, what it is, then what it holds. */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="px-sec">
      <div className="about">
        <h2 id={`${id}-title`}>{title}</h2>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}

export const fieldLabel = "px-lab";
export const inputClass = "px-inp";

/** Native select (fast, accessible, the phone's own picker) styled as the site's field, with a chevron. */
export function Select({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <span className="px-sel">
      <select {...props} className={cn(inputClass, className)} />
      <ChevronDown size={16} aria-hidden />
    </span>
  );
}
export const checkboxClass = "size-5 shrink-0 accent-foreground";
export const primaryButton = "px-btn dark wide";
export const secondaryButton = "px-btn wide";

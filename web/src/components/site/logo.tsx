export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden>
      <rect width="22" height="22" rx="6" className="fill-foreground" />
      <rect
        x="5"
        y="11"
        width="3.2"
        height="6"
        rx="1"
        className="fill-background"
      />
      <rect
        x="9.4"
        y="5"
        width="3.2"
        height="12"
        rx="1"
        className="fill-brand"
      />
      <rect
        x="13.8"
        y="8"
        width="3.2"
        height="9"
        rx="1"
        className="fill-background"
      />
    </svg>
  );
}

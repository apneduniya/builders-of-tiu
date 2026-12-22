import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

// No global motion provider: the only animated pieces (Detent chart, Pixel tiles) read prefers-reduced-motion themselves.
export function Providers({ children }: { children: ReactNode }) {
  return <NuqsAdapter>{children}</NuqsAdapter>;
}

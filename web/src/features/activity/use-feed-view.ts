import { parseAsInteger, parseAsStringLiteral, useQueryStates } from "nuqs";
import { usePage } from "@/lib/store";
import { FEED_KINDS, type Kind } from "./kinds";

/** A kind, or "new": what this browser hasn't been shown yet (lib/seen.ts). */
export type Pick = Kind | "new";

/** What the feed shows: ?kind= and how far it has been opened, ?steps=. In the address, so Back, a reload and a shared
 *  link show the same list. */
export function useFeedView() {
  const [{ kind, steps }, set] = useQueryStates(
    {
      kind: parseAsStringLiteral([
        ...FEED_KINDS,
        "new",
      ] as const satisfies readonly Pick[]),
      steps: parseAsInteger.withDefault(1),
    },
    { history: "replace" },
  );
  const fresh = usePage((s) => s.feedFresh);
  return {
    // an old or shared ?kind=new, with nothing new here, is the whole list
    pick: kind === "new" && fresh?.length === 0 ? null : kind,
    steps,
    /** null until the list has been read */
    fresh,
    setPick: (kind: Pick | null) => set({ kind, steps: null }),
    setSteps: (steps: number) => set({ steps }),
  };
}

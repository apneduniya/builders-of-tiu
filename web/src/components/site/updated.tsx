import { updatedLabel } from "@/lib/updates";

/** "Updated 26 Dec, 5:54 pm": when the board last changed. The watcher brings new work within minutes, so no next time. */
export const Updated = ({ at }: { at: number }) => (
  <span className="px-nw">Updated {updatedLabel(at)}</span>
);

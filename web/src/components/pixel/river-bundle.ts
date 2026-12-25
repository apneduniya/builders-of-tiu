// The scene's own two scripts, outside Next's bundles so they can run before them: the engine (served at
// /river/<hash>.js by app/river) and the few kilobytes of boot code inlined in the hero. Made by scripts/generate.mjs;
// run it again (or restart `bun run dev`) after editing a river-*.ts file.
import "server-only";
import made from "@/generated/river";

export const river = () => made;

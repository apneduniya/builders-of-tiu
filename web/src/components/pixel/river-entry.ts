// The bundled file's two lives (river-engine.ts): a worker, or a script on the page that leaves the engine for river-boot.ts.
import { createEngine, type FromRiver, type ToRiver } from "./river-engine";

if (typeof document === "undefined") {
  const scope = self as unknown as {
    postMessage(m: FromRiver): void;
    onmessage: ((e: MessageEvent<ToRiver>) => void) | null;
  };
  const engine = createEngine((m) => scope.postMessage(m));
  scope.onmessage = (e) => engine.receive(e.data);
} else
  (window as unknown as { __riverEngine: unknown }).__riverEngine =
    createEngine;

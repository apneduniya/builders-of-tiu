import { AsyncLocalStorage } from "node:async_hooks";

// Next takes this from the global scope the first time any part of it loads, and all test files share one process: set in
// one test file, it would depend on which file ran first.
Object.assign(globalThis, { AsyncLocalStorage });

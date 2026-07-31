/**
 * Register resolve hooks for Phase 4.3 tests:
 * 1) stub `server-only`
 * 2) resolve .ts extensionless imports (same as image-validation runner)
 */
import { register } from "node:module";

register("./server-only-resolve-hooks.mjs", import.meta.url);
register("./ts-ext-resolve-hooks.mjs", import.meta.url);

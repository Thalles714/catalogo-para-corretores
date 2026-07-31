/**
 * Resolve hook: map `server-only` to a local empty stub for Node test runners.
 * Chain after ts-ext-resolve when loading Phase 4.3 media modules.
 */
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const stubUrl = pathToFileURL(
  join(dirname(fileURLToPath(import.meta.url)), "server-only-stub.mjs"),
).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return { shortCircuit: true, url: stubUrl };
  }
  return nextResolve(specifier, context);
}

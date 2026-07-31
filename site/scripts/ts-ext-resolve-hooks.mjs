/**
 * Minimal ESM resolve hook so Node --experimental-strip-types can load
 * extensionless / .js relative imports that point at .ts sources (Next/bundler style).
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith(".") || specifier.startsWith("/")) {
    const parent = context.parentURL
      ? dirname(fileURLToPath(context.parentURL))
      : process.cwd();

    const candidates = [];
    if (specifier.endsWith(".js")) {
      candidates.push(specifier.slice(0, -3) + ".ts");
    } else if (!/\.[cm]?[jt]sx?$/.test(specifier)) {
      candidates.push(`${specifier}.ts`);
    }

    for (const candidate of candidates) {
      const abs = join(parent, candidate);
      if (existsSync(abs)) {
        return nextResolve(pathToFileURL(abs).href, context);
      }
    }
  }

  return nextResolve(specifier, context);
}

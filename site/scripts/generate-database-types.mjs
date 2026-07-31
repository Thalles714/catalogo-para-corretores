import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outPath = path.join(root, "src", "types", "database.ts");
const supabaseCli = path.join(
  root,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "supabase.cmd" : "supabase",
);

const aliases = `
// Application-facing aliases retained alongside Supabase's generated schema.
export type CommercialStatus = Database["public"]["Enums"]["commercial_status"]
export type ListingType = Database["public"]["Enums"]["listing_type"]
export type PublicationStatus = Database["public"]["Enums"]["publication_status"]
export type RuralPropertyType = Database["public"]["Enums"]["rural_property_type"]
`;

const result = spawnSync(
  supabaseCli,
  ["gen", "types", "typescript", "--local"],
  {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    shell: process.platform === "win32",
  },
);

if (result.error) throw result.error;

const generated = (result.stdout || "").replace(/^\uFEFF/, "").trim();
if (result.status !== 0 || !generated.includes("export type Database")) {
  process.stderr.write(result.stderr || "");
  process.stderr.write(
    `\ntypes:generate failed (status=${result.status}, stdoutChars=${generated.length})\n`,
  );
  process.exit(result.status ?? 1);
}

await writeFile(outPath, `${generated}\n${aliases}`, "utf8");
console.log(`Wrote ${path.relative(root, outPath)} with application aliases.`);

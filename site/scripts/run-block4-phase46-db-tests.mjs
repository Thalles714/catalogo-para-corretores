import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const root = new URL("..", import.meta.url);
const sql = await readFile(
  new URL("supabase/tests/block4_phase46_publication_media_gate_tests.sql", root),
  "utf8",
);
const result = spawnSync(
  "docker",
  [
    "exec",
    "-i",
    "supabase_db_site",
    "psql",
    "-U",
    "postgres",
    "-d",
    "postgres",
    "-v",
    "ON_ERROR_STOP=1",
  ],
  { input: sql, encoding: "utf8", stdio: ["pipe", "inherit", "inherit"] },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);

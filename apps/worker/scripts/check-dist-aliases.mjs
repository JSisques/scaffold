// Fails the build when dist/ still has an `@/` import: tsc-alias leaves the
// ones it cannot resolve as they are, and Node would fail at startup.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const dist = path.join(import.meta.dirname, "..", "dist");
const offenders = readdirSync(dist, { recursive: true })
  .filter((file) => /\.(js|d\.ts)$/.test(file))
  .filter((file) =>
    /\b(from|import|require)\b\s*\(?\s*["']@\//.test(
      readFileSync(path.join(dist, file), "utf8"),
    ),
  );

if (offenders.length > 0) {
  console.error(`Unresolved @/ imports in dist:\n${offenders.join("\n")}`);
  process.exit(1);
}

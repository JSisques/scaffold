// Resolves `@/` to dist/ while developing. The build rewrites the alias with
// tsc-alias, but `tsc --watch` restarts the server before anything else could.
import { registerHooks } from "node:module";
import path from "node:path";

const dist = path.join(import.meta.dirname, "..", "dist");

registerHooks({
  resolve: (specifier, context, nextResolve) =>
    nextResolve(
      specifier.startsWith("@/")
        ? path.join(dist, specifier.slice(2))
        : specifier,
      context,
    ),
});

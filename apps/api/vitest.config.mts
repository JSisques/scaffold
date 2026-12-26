import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${import.meta.dirname}/src/` },
      // Vitest would load the `module` build of graphql 16 for the sources and
      // Node.js the `main` one for the libraries, and graphql rejects the types
      // of another copy of itself.
      { find: /^graphql$/, replacement: "graphql/index.js" },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["src/**/*.spec.ts"] },
      },
      {
        extends: true,
        test: {
          name: "e2e",
          include: ["test/**/*.e2e-spec.ts"],
          setupFiles: ["test/setup-env.ts"],
          // The tRPC client subscribes with it, and Node.js has it behind a flag.
          execArgv: ["--experimental-eventsource"],
        },
      },
    ],
  },
});

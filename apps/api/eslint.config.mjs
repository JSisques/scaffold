import { config } from "@repo/eslint-config/nest";
import globals from "globals";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config({ root: import.meta.dirname }),
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
  },
  {
    rules: {
      // The app reads PORT from the environment; the root turbo.json is
      // shared and must not change for a single app, so declare it here.
      "turbo/no-undeclared-env-vars": ["warn", { allowList: ["PORT"] }],
    },
  },
];

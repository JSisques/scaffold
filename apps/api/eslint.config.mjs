import { config } from "@repo/eslint-config/nest";
import globals from "globals";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config({ root: import.meta.dirname }),
  {
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    rules: {
      // The app reads these from the environment; the root turbo.json is
      // shared and must not change for a single app, so declare them here.
      "turbo/no-undeclared-env-vars": [
        "warn",
        {
          allowList: [
            "NODE_ENV",
            "PORT",
            "DATABASE_URL",
            "RATE_LIMIT",
            "TRUST_PROXY",
            // Jobs and messaging
            "REDIS_URL",
          ],
        },
      ],
    },
  },
];

import js from "@eslint/js";
import react, { contexts } from "@jsisques/eslint-config/react";
import eslintConfigPrettier from "eslint-config-prettier";
import turboPlugin from "eslint-plugin-turbo";
import globals from "globals";

/**
 * A shared ESLint configuration for React apps organised by contexts.
 *
 * Like `nest.js`, it does not extend `base.js`: `@jsisques/eslint-config`
 * brings the TypeScript parser that its type-aware rules need.
 *
 * @param {{ root: string }} options `root` is the app folder, the one that holds `src/`.
 * @returns {import("eslint").Linter.Config[]}
 * */
export function config({ root }) {
  return [
    js.configs.recommended,
    ...react(),
    ...contexts({ root }),
    eslintConfigPrettier,
    {
      languageOptions: {
        globals: globals.browser,
      },
    },
    {
      plugins: {
        turbo: turboPlugin,
      },
      rules: {
        "turbo/no-undeclared-env-vars": "warn",
      },
    },
    {
      ignores: ["dist/**", "storybook-static/**"],
    },
  ];
}

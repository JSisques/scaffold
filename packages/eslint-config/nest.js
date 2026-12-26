import js from "@eslint/js";
// 3.1.0, until the api adopts the rules of 3.2.0 (#70 and #71).
import nestjs, { ddd } from "@jsisques/eslint-config-api/nestjs";
import eslintConfigPrettier from "eslint-config-prettier";
import turboPlugin from "eslint-plugin-turbo";

/**
 * A shared ESLint configuration for NestJS apps organised in DDD layers.
 *
 * It does not extend `base.js`: `@jsisques/eslint-config` brings the
 * TypeScript parser that its type-aware naming and structure rules need.
 *
 * @param {{ root: string }} options `root` is the app folder, the one that holds `src/`.
 * @returns {import("eslint").Linter.Config[]}
 * */
export function config({ root }) {
  return [
    js.configs.recommended,
    ...nestjs(),
    ...ddd({ root }),
    eslintConfigPrettier,
    {
      files: ["**/*.cjs"],
      rules: {
        "@typescript-eslint/no-require-imports": "off",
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
      ignores: ["dist/**"],
    },
  ];
}

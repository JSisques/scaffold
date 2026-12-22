import { config as baseConfig } from "./base.js";

/**
 * A shared ESLint configuration for NestJS apps in the repository.
 *
 * Extends the base configuration with:
 * - a `files` pattern so TypeScript files are actually linted (the base
 *   config only matches the default JavaScript extensions);
 * - the Babel `decorators-legacy` parser plugin, because NestJS relies on
 *   TypeScript's experimental decorators (`@Controller()`, `@Injectable()`,
 *   ...), which the base parser options do not enable.
 *
 * @type {import("eslint").Linter.Config[]}
 * */
export const config = [
  ...baseConfig,
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        babelOptions: {
          parserOpts: {
            plugins: ["decorators-legacy"],
          },
        },
      },
    },
  },
  {
    files: ["**/*.ts"],
    rules: {
      // The Babel parser strips TypeScript types before linting, so
      // type-only imports and annotations look unused to this rule.
      // Unused locals and parameters are enforced by tsc instead
      // (noUnusedLocals / noUnusedParameters in each app, run by
      // `check-types`).
      "no-unused-vars": "off",
    },
  },
];

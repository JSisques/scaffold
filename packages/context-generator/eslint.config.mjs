import { config } from "@repo/eslint-config/base";
import { config as nest } from "@repo/eslint-config/nest";
import globals from "globals";

// `base` lints JavaScript. The TypeScript rules are the ones that `nest` has,
// without its rules for apps organised in DDD layers.
const typescript = nest({ root: import.meta.dirname }).filter((block) =>
  block.name?.startsWith("typescript-eslint/"),
);

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  ...typescript,
  { languageOptions: { globals: { ...globals.node } } },
];

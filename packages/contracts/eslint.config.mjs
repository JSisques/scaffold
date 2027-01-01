import { config } from "@repo/eslint-config/base";
import { config as nest } from "@repo/eslint-config/nest";

// The parser of `base` does not know the types of TypeScript, so it takes the
// one of `nest`, whose other rules are for apps organised in DDD layers.
const { parser } = nest({ root: import.meta.dirname }).find(
  (block) => block.name === "@jsisques/ddd/structure",
).languageOptions;

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  { files: ["**/*.ts"], languageOptions: { parser } },
  // setup:if grpc
  // What `pnpm run proto` writes.
  { ignores: ["src/generated/**"] },
  // setup:end
];

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { removeUnusedImports } from "./imports.ts";

describe("removeUnusedImports", () => {
  it("removes the names that are not used, and the imports left empty", () => {
    assert.equal(
      removeUnusedImports(`import "reflect-metadata";
import main, { a, type B, c as d } from "one";
import {
  gone,
  type Gone,
} from "two";
import * as all from "three";
import type { Used } from "four";

// It says gone.
d(main, all);
const value: Used = "";
`),
      `import "reflect-metadata";
import main, { c as d } from "one";
import * as all from "three";
import type { Used } from "four";

// It says gone.
d(main, all);
const value: Used = "";
`,
    );
  });

  it("does not take a part of another name for a use", () => {
    assert.equal(
      removeUnusedImports('import { note } from "a";\nnotes(aNote, $note);\n'),
      "notes(aNote, $note);\n",
    );
  });
});

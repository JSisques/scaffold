import assert from "node:assert/strict";
import { stripTypeScriptTypes } from "node:module";
import { describe, it } from "node:test";
import { Script } from "node:vm";
import type { IField } from "../../model/model.ts";
import { toName } from "../../model/names.ts";
import { applicationTemplates } from "./application.ts";
import { toContext } from "./context.ts";
import { domainTemplates } from "./domain.ts";
import { infrastructureTemplates } from "./infrastructure.ts";

const field: IField = { name: "title", type: "string", optional: false };

describe("the name of the entity", () => {
  // Names of an entity that are also the ones of something in the specs.
  for (const entity of ["build", "event", "record"]) {
    it(`does not clash with a variable of the specs: ${entity}`, () => {
      const context = toContext({
        context: toName("sales"),
        entity: toName(entity),
        plural: toName(`${entity}-list`),
        fields: [field],
        operations: ["create", "search", "update", "delete"],
        transports: [],
      });
      const specs = [
        ...domainTemplates(context),
        ...applicationTemplates(context),
        ...infrastructureTemplates(context),
      ].filter(({ path }) => path.endsWith(".spec.ts"));

      assert.notEqual(specs.length, 0);
      for (const { path, body } of specs) {
        // Only compiled: a name that is declared twice is a syntax error.
        assert.doesNotThrow(
          () => new Script(`async () => {${stripTypeScriptTypes(body)}}`),
          path,
        );
      }
    });
  }
});

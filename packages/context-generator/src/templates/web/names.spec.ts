import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { WEB_CLIENTS } from "../../model/model.ts";
import { toName } from "../../model/names.ts";
import { webTemplates } from "./index.ts";

describe("the name of the entity in the web app", () => {
  // Names of an entity that are also the ones of a variable of the templates.
  for (const entity of ["client", "page", "row", "screen", "user"]) {
    for (const client of WEB_CLIENTS) {
      it(`does not name a variable: ${entity}, with ${client}`, () => {
        const { files } = webTemplates(
          {
            context: toName("sales"),
            entity: toName(entity),
            plural: toName(`${entity}s`),
            fields: [{ name: "title", type: "string", optional: false }],
            operations: ["create", "search", "update", "delete"],
            transports: [client],
            web: client,
          },
          client,
          { e2e: false },
        );

        for (const { path, content } of files) {
          assert.doesNotMatch(
            content,
            // `const user = { id: "1"`, or `user: INewUser` in a function.
            new RegExp(
              `const ${entity} = \\{\\s*(id|title):|\\b${entity}: I(New)?${toName(entity).pascal}(Update|Delete)?\\b`,
            ),
            path,
          );
        }
      });
    }
  }
});

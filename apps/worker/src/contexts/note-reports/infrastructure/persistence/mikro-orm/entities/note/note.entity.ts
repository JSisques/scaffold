import { defineEntity, p } from "@mikro-orm/core";

/**
 * A read only view of the `note` table of the api: it has no migrations. If the
 * api changes these columns, change them here too.
 */
export const NoteEntity = defineEntity({
  name: "NoteEntity",
  expression: "select id, created_at from note",
  properties: { id: p.uuid(), createdAt: p.datetime() },
});

import { defineEntity, p } from "@mikro-orm/core";

/** The stored shape of a note; the aggregate carries no ORM metadata. */
export const NoteEntity = defineEntity({
  name: "NoteEntity",
  tableName: "notes",
  properties: {
    id: p.uuid().primary(),
    title: p.string().length(120),
    content: p.text(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});

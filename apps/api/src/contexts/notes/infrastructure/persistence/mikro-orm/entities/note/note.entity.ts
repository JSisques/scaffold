import { defineEntity, p } from "@mikro-orm/core";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

/** The stored shape of a note; the aggregate carries no ORM metadata. */
export const NoteEntity = defineEntity({
  name: "NoteEntity",
  tableName: "notes",
  properties: {
    id: p.uuid().primary(),
    title: p.string().length(NoteTitleValueObject.MAX_LENGTH),
    content: p.text(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});

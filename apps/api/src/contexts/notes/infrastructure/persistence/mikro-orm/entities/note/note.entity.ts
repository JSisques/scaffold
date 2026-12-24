import { defineEntity, p } from "@mikro-orm/core";
import { NOTE_TITLE_MAX_LENGTH } from "@/contexts/notes/domain/constants/note-title-max-length/note-title-max-length.constants";

/** The stored shape of a note; the aggregate carries no ORM metadata. */
export const NoteEntity = defineEntity({
  name: "NoteEntity",
  tableName: "notes",
  properties: {
    id: p.uuid().primary(),
    title: p.string().length(NOTE_TITLE_MAX_LENGTH),
    content: p.text(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});

import { z } from "zod";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export const noteCreateSchema = z.strictObject({
  title: z
    .string()
    .describe(`1 to ${NoteTitleValueObject.MAX_LENGTH} characters`),
  content: z
    .string()
    .describe(`Up to ${NoteContentValueObject.MAX_LENGTH} characters`),
});

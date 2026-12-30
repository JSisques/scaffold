import { z } from "zod";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export const noteUpdateSchema = z.strictObject({
  id: z.string().describe("Id of the note"),
  title: z
    .string()
    .optional()
    .describe(
      `1 to ${NoteTitleValueObject.MAX_LENGTH} characters. Unchanged if left out`,
    ),
  content: z
    .string()
    .optional()
    .describe(
      `Up to ${NoteContentValueObject.MAX_LENGTH} characters. Unchanged if left out`,
    ),
});

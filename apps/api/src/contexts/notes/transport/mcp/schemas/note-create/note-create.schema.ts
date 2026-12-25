import { z } from "zod";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export const noteCreateSchema = z.strictObject({
  title: z.string().describe(`1 to ${NoteTitle.MAX_LENGTH} characters`),
  content: z.string().describe(`Up to ${NoteContent.MAX_LENGTH} characters`),
});

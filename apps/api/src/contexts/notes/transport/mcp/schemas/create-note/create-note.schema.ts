import { z } from "zod";
import { NOTE_CONTENT_MAX_LENGTH } from "@/contexts/notes/domain/constants/note-content-max-length/note-content-max-length.constants";
import { NOTE_TITLE_MAX_LENGTH } from "@/contexts/notes/domain/constants/note-title-max-length/note-title-max-length.constants";

export const createNoteSchema = z.strictObject({
  title: z.string().describe(`1 to ${NOTE_TITLE_MAX_LENGTH} characters`),
  content: z.string().describe(`Up to ${NOTE_CONTENT_MAX_LENGTH} characters`),
});

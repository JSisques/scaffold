import type { FilterFieldDefinition } from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

/** The fields a caller may filter and sort on. Their type gives their operators. */
export const NOTE_FILTER_FIELDS = {
  title: "string",
  createdAt: "date",
} as const satisfies Partial<
  Record<keyof NoteViewModel, FilterFieldDefinition>
>;

import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";

/** A field left out does not change. */
export type INoteUpdateInput = Pick<INotePrimitives, "id"> &
  Partial<Pick<INotePrimitives, "title" | "content">>;

import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";

export type INoteCreateInput = Pick<INotePrimitives, "title" | "content">;

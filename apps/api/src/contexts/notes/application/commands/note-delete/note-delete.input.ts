import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";

export type INoteDeleteInput = Pick<INotePrimitives, "id">;

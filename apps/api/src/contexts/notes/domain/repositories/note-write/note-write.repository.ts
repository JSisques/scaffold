import type {
  IDeleteRepository,
  IWriteRepository,
} from "@jsisques/ddd-kit/domain";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import type { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";

export const NOTE_WRITE_REPOSITORY_TOKEN = Symbol(
  "NOTE_WRITE_REPOSITORY_TOKEN",
);

export type INoteWriteRepository = IWriteRepository<
  NoteIdValueObject,
  NoteAggregate
> &
  IDeleteRepository<NoteIdValueObject, NoteAggregate>;

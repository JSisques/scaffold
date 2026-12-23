import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { Note } from "../../aggregates/note/note.aggregate";
import type { NoteId } from "../../value-objects/note-id/note-id.vo";

export const NOTE_WRITE_REPOSITORY = Symbol("NOTE_WRITE_REPOSITORY");

export type INoteWriteRepository = IWriteRepository<NoteId, Note>;

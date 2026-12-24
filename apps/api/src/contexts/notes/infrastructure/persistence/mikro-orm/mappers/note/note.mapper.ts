import type { IPersistenceMapper } from "@jsisques/ddd-kit/infrastructure";
import type { InferEntity } from "@mikro-orm/core";
import { Injectable } from "@nestjs/common";
import { Note } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteId } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { NoteEntity } from "@/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";

type NoteRecord = InferEntity<typeof NoteEntity>;

@Injectable()
export class NoteMapper implements IPersistenceMapper<Note, NoteRecord> {
  toDomain(record: NoteRecord): Note {
    return new Note({
      id: new NoteId({ value: record.id }),
      title: new NoteTitle({ value: record.title }),
      content: new NoteContent({ value: record.content }),
      createdAt: record.createdAt,
      version: record.version,
    });
  }

  toPersistence(note: Note): NoteRecord {
    return {
      id: note.id.value,
      title: note.title.value,
      content: note.content.value,
      createdAt: note.createdAt,
      version: note.version,
    };
  }

  toViewModel(record: NoteRecord): NoteViewModel {
    return new NoteViewModel({
      id: record.id,
      title: record.title,
      content: record.content,
      createdAt: record.createdAt,
      version: record.version,
    });
  }
}

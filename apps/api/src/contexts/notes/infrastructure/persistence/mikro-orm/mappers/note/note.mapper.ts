import { DateValueObject } from "@jsisques/ddd-kit/domain";
import type { IPersistenceMapper } from "@jsisques/ddd-kit/infrastructure";
import type { InferEntity } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import {
  type INoteBuilderFactory,
  NOTE_BUILDER_FACTORY_TOKEN,
} from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { NoteEntity } from "@/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";

type NoteRecord = InferEntity<typeof NoteEntity>;

@Injectable()
export class NoteMapper implements IPersistenceMapper<
  NoteAggregate,
  NoteRecord
> {
  constructor(
    @Inject(NOTE_BUILDER_FACTORY_TOKEN)
    private readonly builders: INoteBuilderFactory,
  ) {}

  toDomain(record: NoteRecord): NoteAggregate {
    return this.builders
      .create()
      .withId(new NoteIdValueObject(record.id))
      .withTitle(new NoteTitleValueObject(record.title))
      .withContent(new NoteContentValueObject(record.content))
      .withCreatedAt(new DateValueObject(record.createdAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(note: NoteAggregate): NoteRecord {
    return {
      id: note.id.value,
      title: note.title.value,
      content: note.content.value,
      createdAt: note.createdAt.value,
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

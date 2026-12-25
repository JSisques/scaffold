import { MikroOrmReadRepository } from "@jsisques/nestjs-kit/mikro-orm";
import type { InferEntity } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { INoteReadRepository } from "@/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteEntity } from "@/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteMapper } from "@/contexts/notes/infrastructure/persistence/mikro-orm/mappers/note/note.mapper";

@Injectable()
export class NoteReadMikroOrmRepository
  extends MikroOrmReadRepository<
    NoteIdValueObject,
    InferEntity<typeof NoteEntity>,
    NoteViewModel
  >
  implements INoteReadRepository
{
  constructor(em: EntityManager, mapper: NoteMapper) {
    super({
      em,
      entity: NoteEntity,
      toView: (record) => mapper.toViewModel(record),
    });
  }
}

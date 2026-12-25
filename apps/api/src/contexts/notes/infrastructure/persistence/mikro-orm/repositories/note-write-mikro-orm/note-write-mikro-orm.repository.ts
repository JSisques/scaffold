import type { IEventBus } from "@jsisques/ddd-kit/application";
import { EVENT_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  MikroOrmUnitOfWork,
  MikroOrmWriteRepository,
  UNIT_OF_WORK,
} from "@jsisques/nestjs-kit/mikro-orm";
import type { InferEntity } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Inject, Injectable } from "@nestjs/common";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import type { INoteWriteRepository } from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import type { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteEntity } from "@/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteMapper } from "@/contexts/notes/infrastructure/persistence/mikro-orm/mappers/note/note.mapper";

@Injectable()
export class NoteWriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    NoteIdValueObject,
    NoteAggregate,
    InferEntity<typeof NoteEntity>
  >
  implements INoteWriteRepository
{
  constructor(
    em: EntityManager,
    mapper: NoteMapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({ em, unitOfWork, eventBus, entity: NoteEntity, mapper });
  }
}

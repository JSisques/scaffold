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
import type { NoteReportAggregate } from "@/contexts/note-reports/domain/aggregates/note-report/note-report.aggregate";
import type { INoteReportWriteRepository } from "@/contexts/note-reports/domain/repositories/note-report-write/note-report-write.repository";
import type { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";
import { NoteReportEntity } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/entities/note-report/note-report.entity";
import { NoteReportMapper } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/mappers/note-report/note-report.mapper";

@Injectable()
export class NoteReportWriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    NoteReportIdValueObject,
    NoteReportAggregate,
    InferEntity<typeof NoteReportEntity>
  >
  implements INoteReportWriteRepository
{
  constructor(
    em: EntityManager,
    mapper: NoteReportMapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({ em, unitOfWork, eventBus, entity: NoteReportEntity, mapper });
  }
}

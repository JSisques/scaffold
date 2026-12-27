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
import type { ActivityAggregate } from "@/contexts/activity/domain/aggregates/activity/activity.aggregate";
import type { IActivityWriteRepository } from "@/contexts/activity/domain/repositories/activity-write/activity-write.repository";
import type { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";
import { ActivityEntity } from "@/contexts/activity/infrastructure/persistence/mikro-orm/entities/activity/activity.entity";
import { ActivityMapper } from "@/contexts/activity/infrastructure/persistence/mikro-orm/mappers/activity/activity.mapper";

@Injectable()
export class ActivityWriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    ActivityIdValueObject,
    ActivityAggregate,
    InferEntity<typeof ActivityEntity>
  >
  implements IActivityWriteRepository
{
  constructor(
    em: EntityManager,
    mapper: ActivityMapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({ em, unitOfWork, eventBus, entity: ActivityEntity, mapper });
  }
}

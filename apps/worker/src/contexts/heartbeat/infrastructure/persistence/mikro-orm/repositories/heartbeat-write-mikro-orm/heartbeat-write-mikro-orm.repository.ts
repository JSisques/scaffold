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
import type { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import type { IHeartbeatWriteRepository } from "@/contexts/heartbeat/domain/repositories/heartbeat-write/heartbeat-write.repository";
import type { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import { HeartbeatEntity } from "@/contexts/heartbeat/infrastructure/persistence/mikro-orm/entities/heartbeat/heartbeat.entity";
import { HeartbeatMapper } from "@/contexts/heartbeat/infrastructure/persistence/mikro-orm/mappers/heartbeat/heartbeat.mapper";

@Injectable()
export class HeartbeatWriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    HeartbeatIdValueObject,
    HeartbeatAggregate,
    InferEntity<typeof HeartbeatEntity>
  >
  implements IHeartbeatWriteRepository
{
  constructor(
    em: EntityManager,
    mapper: HeartbeatMapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({ em, unitOfWork, eventBus, entity: HeartbeatEntity, mapper });
  }
}

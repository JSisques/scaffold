import { DateValueObject } from "@jsisques/ddd-kit/domain";
import type { IPersistenceMapper } from "@jsisques/ddd-kit/infrastructure";
import type { InferEntity } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import type { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import {
  type IHeartbeatBuilderFactory,
  HEARTBEAT_BUILDER_FACTORY_TOKEN,
} from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";
import { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import type { HeartbeatEntity } from "@/contexts/heartbeat/infrastructure/persistence/mikro-orm/entities/heartbeat/heartbeat.entity";

type HeartbeatRecord = InferEntity<typeof HeartbeatEntity>;

@Injectable()
export class HeartbeatMapper implements IPersistenceMapper<
  HeartbeatAggregate,
  HeartbeatRecord
> {
  constructor(
    @Inject(HEARTBEAT_BUILDER_FACTORY_TOKEN)
    private readonly builders: IHeartbeatBuilderFactory,
  ) {}

  toDomain(record: HeartbeatRecord): HeartbeatAggregate {
    return this.builders
      .create()
      .withId(new HeartbeatIdValueObject(record.id))
      .withRecordedAt(new DateValueObject(record.recordedAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(heartbeat: HeartbeatAggregate): HeartbeatRecord {
    return {
      id: heartbeat.id.value,
      recordedAt: heartbeat.recordedAt.value,
      version: heartbeat.version,
    };
  }
}

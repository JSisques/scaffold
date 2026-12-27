import { DateValueObject, UuidValueObject } from "@jsisques/ddd-kit/domain";
import type { IPersistenceMapper } from "@jsisques/ddd-kit/infrastructure";
import type { InferEntity } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import type { ActivityAggregate } from "@/contexts/activity/domain/aggregates/activity/activity.aggregate";
import {
  ACTIVITY_BUILDER_FACTORY_TOKEN,
  type IActivityBuilderFactory,
} from "@/contexts/activity/domain/builders/activity/activity-builder.factory";
import { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";
import type { ActivityEntity } from "@/contexts/activity/infrastructure/persistence/mikro-orm/entities/activity/activity.entity";

type ActivityRecord = InferEntity<typeof ActivityEntity>;

@Injectable()
export class ActivityMapper implements IPersistenceMapper<
  ActivityAggregate,
  ActivityRecord
> {
  constructor(
    @Inject(ACTIVITY_BUILDER_FACTORY_TOKEN)
    private readonly builders: IActivityBuilderFactory,
  ) {}

  toDomain(record: ActivityRecord): ActivityAggregate {
    return this.builders
      .create()
      .withId(new ActivityIdValueObject(record.id))
      .withSubjectId(new UuidValueObject(record.subjectId))
      .withOccurredAt(new DateValueObject(record.occurredAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(activity: ActivityAggregate): ActivityRecord {
    return {
      id: activity.id.value,
      subjectId: activity.subjectId.value,
      occurredAt: activity.occurredAt.value,
      version: activity.version,
    };
  }
}
